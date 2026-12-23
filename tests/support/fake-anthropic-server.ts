import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { payloadForSchema } from "./ai-payloads";

export type FakeScenario = "valid" | "invalid-json" | "invalid-schema" | "401" | "429" | "500" | "timeout";

export interface FakeServerOptions {
  /** Puerto fijo; por defecto uno libre. */
  readonly port?: number;
  /**
   * Expone `POST /__control` para cambiar la respuesta desde otro proceso
   * (pruebas de interfaz). Solo escucha en 127.0.0.1.
   */
  readonly controlEndpoint?: boolean;
}

export interface FakeControl {
  readonly scenario?: FakeScenario;
  readonly payload?: unknown;
  readonly rawText?: string | null;
  readonly stopReason?: string;
  /** Milisegundos que tarda en responder, para observar la carga. */
  readonly delayMs?: number;
}

/** Simula únicamente el endpoint de Messages; no registra cuerpos ni credenciales. */
export async function startFakeAnthropicServer(initial: FakeScenario = "valid", options: FakeServerOptions = {}) {
  let scenario = initial;
  let responsePayload: unknown | null = null;
  let authorizationMatches = false;
  let requestCount = 0;
  let rawText: string | null = null;
  let stopReason = "end_turn";
  let delayMs = 0;
  // Solo metadatos de la última petición: nunca el contenido del prompt.
  let lastRequest: { maxTokens?: number; hasOutputSchema: boolean } | null = null;
  const sockets = new Set<import("node:net").Socket>();
  const server: Server = createServer((req, res) => {
    if (options.controlEndpoint && req.method === "POST" && req.url === "/__control") {
      const body: Buffer[] = [];
      req.on("data", (chunk: Buffer) => body.push(chunk));
      req.on("end", () => {
        const control = JSON.parse(Buffer.concat(body).toString("utf8") || "{}") as FakeControl;
        scenario = control.scenario ?? "valid";
        responsePayload = control.payload ?? null;
        rawText = control.rawText ?? null;
        stopReason = control.stopReason ?? "end_turn";
        delayMs = control.delayMs ?? 0;
        res.writeHead(204).end();
      });
      return;
    }
    if (req.method !== "POST" || req.url !== "/v1/messages") { res.writeHead(404).end(); return; }
    requestCount++;
    authorizationMatches = req.headers.authorization === "Bearer test-only-fake-key";
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      let schema: unknown;
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { max_tokens?: number; output_config?: { format?: { schema?: unknown } } };
        schema = body.output_config?.format?.schema;
        lastRequest = { maxTokens: body.max_tokens, hasOutputSchema: Boolean(body.output_config?.format) };
      } catch { lastRequest = null; }
      if (delayMs > 0) setTimeout(() => respond(schema), delayMs);
      else respond(schema);
    });
    function respond(schema: unknown) {
    if (scenario === "timeout" || res.destroyed) return;
    if (scenario === "401" || scenario === "429" || scenario === "500") {
      res.writeHead(Number(scenario), { "content-type": "application/json", "retry-after": "0" });
      res.end(JSON.stringify({ type: "error", error: { type: "test_error", message: "simulated error" } }));
      return;
    }
    const payload = rawText ?? (scenario === "invalid-json" ? "{invalid" : JSON.stringify(responsePayload ?? (scenario === "invalid-schema" ? { language: "es", sections: [] } : payloadForSchema(schema))));
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "msg_test", type: "message", role: "assistant", model: "test-model", stop_reason: stopReason, stop_sequence: null, content: [{ type: "text", text: payload }], usage: { input_tokens: 1, output_tokens: 1 } }));
    }
  });
  server.on("connection", (socket) => { sockets.add(socket); socket.on("close", () => sockets.delete(socket)); });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(options.port ?? 0, "127.0.0.1", resolve); });
  const baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseURL,
    setScenario(value: FakeScenario) { scenario = value; },
    setResponsePayload(value: unknown) { responsePayload = value; },
    /** Texto literal de la respuesta, por ejemplo JSON envuelto en un bloque de código. */
    setRawText(value: string | null) { rawText = value; },
    setStopReason(value: string) { stopReason = value; },
    getMetadata() { return { authorizationMatches, requestCount, lastRequest }; },
    async close() { for (const socket of sockets) socket.destroy(); await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); },
  };
}
