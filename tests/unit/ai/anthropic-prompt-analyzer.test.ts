import Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PromptAnalyzerError } from "@/domain/ports/prompt-analyzer";
import {
  AnthropicPromptAnalyzer,
  createAnthropicPromptAnalyzer,
  type AnthropicMessagesClient,
} from "@/infrastructure/ai/anthropic-prompt-analyzer";

import { validAnalysisPayload } from "../../support/analysis-fixtures";

/**
 * Pruebas del adaptador con respuestas SIMULADAS: no hay red ni API key real.
 */
const FAKE_KEY = "clave-ficticia-NoDebeAparecer";
const PROMPT = "PROMPT-PRIVADO: resume el informe trimestral de la empresa";
const MODEL = "modelo-de-prueba";

function message(overrides: Record<string, unknown>) {
  return {
    id: "msg_simulado",
    type: "message",
    role: "assistant",
    model: "modelo-de-prueba-resuelto",
    stop_reason: "end_turn",
    content: [{ type: "text", text: JSON.stringify(validAnalysisPayload()) }],
    ...overrides,
  } as unknown as Anthropic.Message;
}

function analyzerReturning(response: unknown) {
  const create = vi.fn(async (_params: Anthropic.MessageCreateParamsNonStreaming) => response as Anthropic.Message);
  const client: AnthropicMessagesClient = { messages: { create } };
  return { analyzer: new AnthropicPromptAnalyzer(client, MODEL), create };
}

function analyzerThrowing(error: unknown) {
  const create = vi.fn(async () => {
    throw error;
  });
  return new AnthropicPromptAnalyzer({ messages: { create } }, MODEL);
}

const apiError = (status: number) =>
  Anthropic.APIError.generate(
    status,
    { type: "error", error: { type: "x", message: `detalle interno con ${FAKE_KEY} y ${PROMPT}` } },
    `mensaje con ${FAKE_KEY} y ${PROMPT}`,
    new Headers(),
  );

describe("AnthropicPromptAnalyzer (adaptador, respuestas simuladas)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("devuelve el JSON del proveedor con proveedor y modelo (NEXO-AI-002)", async () => {
    const { analyzer } = analyzerReturning(message({}));
    const output = await analyzer.analyze({ promptText: PROMPT });

    expect(output.providerType).toBe("anthropic");
    expect(output.model).toBe("modelo-de-prueba-resuelto");
    expect(output.payload).toEqual(validAnalysisPayload());
  });

  it("envía el modelo configurado, el prompt como dato y pide salida estructurada", async () => {
    const { analyzer, create } = analyzerReturning(message({}));
    await analyzer.analyze({ promptText: PROMPT });

    const params = create.mock.calls[0]![0] as unknown as Record<string, any>;
    expect(params.model).toBe(MODEL);
    expect(params.stream).toBeUndefined();
    expect(JSON.stringify(params.messages)).toContain(PROMPT);
    expect(params.system).not.toContain(PROMPT);
    expect(params.output_config.format.type).toBe("json_schema");
    const section = params.output_config.format.schema.properties.sections.items;
    expect(section.additionalProperties).toBe(false);
    expect(section.properties.key.enum).toEqual([
      "role", "task", "audience", "context", "tone", "format", "examples",
    ]);
    expect(section.properties.status.enum).toEqual(["complete", "missing", "unclear"]);
    expect(params.tool_choice).toBeUndefined();
  });

  it("NEXO-AI-008: las instrucciones no piden cadena de pensamiento y usan criterios verificables", async () => {
    const { analyzer, create } = analyzerReturning(message({}));
    await analyzer.analyze({ promptText: PROMPT });
    const params = create.mock.calls[0]![0] as unknown as Record<string, any>;
    const instructions = `${params.system}\n${JSON.stringify(params.messages)}`;

    expect(instructions).not.toMatch(/paso a paso|step by step|chain of thought|razona en voz alta|muestra tu razonamiento/i);
    expect(params.thinking).toBeUndefined();
    expect(JSON.stringify(params.output_config.format.schema)).not.toMatch(/reasoning|razonamiento|thinking/i);
    expect(params.system).toMatch(/Comprobaciones antes de responder/);
    expect(params.system).toMatch(/no inventes/i);
  });

  it.each([
    ["texto que no es JSON", message({ content: [{ type: "text", text: "Claro, aquí tienes el análisis:" }] })],
    ["sin bloque de texto", message({ content: [] })],
    ["respuesta truncada", message({ stop_reason: "max_tokens", content: [{ type: "text", text: '{"language":"es","sec' }] })],
    ["rechazo del modelo", message({ stop_reason: "refusal", content: [] })],
  ])("NEXO-AI-006: %s produce un error de respuesta inválida", async (_label, response) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { analyzer } = analyzerReturning(response);
    await expect(analyzer.analyze({ promptText: PROMPT })).rejects.toMatchObject({
      name: "PromptAnalyzerError",
      kind: "invalid_response",
    });
  });

  it.each([
    [401, "configuration"],
    [403, "configuration"],
    [404, "configuration"],
    [400, "unavailable"],
    [429, "unavailable"],
    [500, "unavailable"],
    [529, "unavailable"],
  ])("NEXO-AI-007: un error HTTP %i del proveedor se normaliza como %s", async (status, kind) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const error = await analyzerThrowing(apiError(status))
      .analyze({ promptText: PROMPT })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PromptAnalyzerError);
    expect((error as PromptAnalyzerError).kind).toBe(kind);
    expect((error as Error).message).not.toContain(FAKE_KEY);
    expect((error as Error).message).not.toContain(PROMPT);
    expect((error as { cause?: unknown }).cause).toBeUndefined();
  });

  it("un fallo de conexión o un error inesperado se normaliza como no disponible", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      analyzerThrowing(new Anthropic.APIConnectionError({ message: "ECONNREFUSED" })).analyze({ promptText: PROMPT }),
    ).rejects.toMatchObject({ kind: "unavailable" });
    await expect(
      analyzerThrowing(new TypeError(`fallo con ${PROMPT}`)).analyze({ promptText: PROMPT }),
    ).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("NEXO-AI-010: ningún log contiene el prompt, la respuesta ni la API key", async () => {
    const spies = (["error", "warn", "log", "info", "debug"] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    );
    const RESPONSE_TEXT = "RESPUESTA-COMPLETA-PRIVADA no es JSON";

    await analyzerThrowing(apiError(500)).analyze({ promptText: PROMPT }).catch(() => {});
    await analyzerReturning(message({ content: [{ type: "text", text: RESPONSE_TEXT }] }))
      .analyzer.analyze({ promptText: PROMPT })
      .catch(() => {});
    await analyzerReturning(message({})).analyzer.analyze({ promptText: PROMPT });

    const logged = spies.flatMap((spy) => spy.mock.calls.map((call) => call.join(" "))).join("\n");
    expect(logged).not.toBe("");
    expect(logged).not.toContain(PROMPT);
    expect(logged).not.toContain(FAKE_KEY);
    expect(logged).not.toContain(RESPONSE_TEXT);
    expect(logged).not.toContain("language");
  });

  describe("configuración (NEXO-AI-007)", () => {
    it.each([
      ["falta la API key", { ANTHROPIC_MODEL: MODEL }, "ANTHROPIC_API_KEY"],
      ["falta el modelo", { ANTHROPIC_API_KEY: FAKE_KEY }, "ANTHROPIC_MODEL"],
      ["la API key está en blanco", { ANTHROPIC_API_KEY: "  ", ANTHROPIC_MODEL: MODEL }, "ANTHROPIC_API_KEY"],
    ])("%s: error de configuración accionable que no filtra secretos", (_label, env, variable) => {
      try {
        createAnthropicPromptAnalyzer(env);
        expect.unreachable();
      } catch (error) {
        expect(error).toBeInstanceOf(PromptAnalyzerError);
        expect((error as PromptAnalyzerError).kind).toBe("configuration");
        expect((error as Error).message).toContain(variable);
        expect((error as Error).message).not.toContain(FAKE_KEY);
      }
    });

    it("con la configuración completa crea el adaptador sin llamar a la red", () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const analyzer = createAnthropicPromptAnalyzer({ ANTHROPIC_API_KEY: FAKE_KEY, ANTHROPIC_MODEL: MODEL });
      expect(analyzer).toBeInstanceOf(AnthropicPromptAnalyzer);
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });
});
