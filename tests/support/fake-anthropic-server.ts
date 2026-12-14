import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { validAnalysisPayload } from "./analysis-fixtures";

export type FakeScenario = "valid" | "invalid-json" | "invalid-schema" | "401" | "429" | "500" | "timeout";

/** Simula únicamente el endpoint de Messages; no registra cuerpos ni credenciales. */
export async function startFakeAnthropicServer(initial: FakeScenario = "valid") {
  let scenario = initial;
  let responsePayload: unknown | null = null;
  let authorizationMatches = false;
  let requestCount = 0;
  const sockets = new Set<import("node:net").Socket>();
  const server: Server = createServer((req, res) => {
    if (req.method !== "POST" || req.url !== "/v1/messages") { res.writeHead(404).end(); return; }
    requestCount++;
    authorizationMatches = req.headers.authorization === "Bearer test-only-fake-key";
    req.resume();
    if (scenario === "timeout") return;
    if (scenario === "401" || scenario === "429" || scenario === "500") {
      res.writeHead(Number(scenario), { "content-type": "application/json", "retry-after": "0" });
      res.end(JSON.stringify({ type: "error", error: { type: "test_error", message: "simulated error" } }));
      return;
    }
    const payload = scenario === "invalid-json" ? "{invalid" : JSON.stringify(responsePayload ?? (scenario === "invalid-schema" ? { language: "es", sections: [] } : validAnalysisPayload()));
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "msg_test", type: "message", role: "assistant", model: "test-model", stop_reason: "end_turn", stop_sequence: null, content: [{ type: "text", text: payload }], usage: { input_tokens: 1, output_tokens: 1 } }));
  });
  server.on("connection", (socket) => { sockets.add(socket); socket.on("close", () => sockets.delete(socket)); });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseURL,
    setScenario(value: FakeScenario) { scenario = value; },
    setResponsePayload(value: unknown) { responsePayload = value; },
    getMetadata() { return { authorizationMatches, requestCount }; },
    async close() { for (const socket of sockets) socket.destroy(); await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); },
  };
}
