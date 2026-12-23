import Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AiOutputLimitError, AiProviderError } from "@/domain/ports/ai-provider";
import { AnthropicAiProvider, MAX_OUTPUT_TOKENS, type AnthropicTextClient } from "@/infrastructure/ai/anthropic-ai-provider";

function message(text: string, stopReason: Anthropic.Message["stop_reason"] = "end_turn"): Anthropic.Message {
  return {
    id: "msg_test", type: "message", role: "assistant", model: "test-model", stop_reason: stopReason, stop_sequence: null,
    content: [{ type: "text", text, citations: null }],
    usage: { input_tokens: 1, output_tokens: 1 },
  } as unknown as Anthropic.Message;
}

function clientReturning(result: Anthropic.Message | Error) {
  const create = vi.fn(async (_params: Anthropic.MessageCreateParamsNonStreaming) => { if (result instanceof Error) throw result; return result; });
  return { client: { messages: { create } } as unknown as AnthropicTextClient, create };
}

describe("AnthropicAiProvider", () => {
  afterEach(() => vi.restoreAllMocks());

  it("pide salida estructurada cuando el caso de uso envía un esquema", async () => {
    const { client, create } = clientReturning(message("{}"));
    const schema = { type: "object", properties: {} };
    await new AnthropicAiProvider(client, "m").generateText({ instructions: "i", input: "x", responseSchema: schema, maxOutputTokens: 6000 });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      max_tokens: 6000,
      output_config: { format: { type: "json_schema", schema } },
    }));
  });

  it("no envía output_config sin esquema y limita max_tokens al umbral sin streaming", async () => {
    const { client, create } = clientReturning(message("texto"));
    await new AnthropicAiProvider(client, "m").generateText({ input: "x", maxOutputTokens: 999_999 });
    const params = create.mock.calls[0]![0] as unknown as Record<string, unknown>;
    expect(params.output_config).toBeUndefined();
    expect(params.max_tokens).toBe(MAX_OUTPUT_TOKENS);
    expect(MAX_OUTPUT_TOKENS).toBeLessThan(21_333);
  });

  it("convierte stop_reason max_tokens en AiOutputLimitError", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = clientReturning(message('{"variants":[', "max_tokens"));
    await expect(new AnthropicAiProvider(client, "m").generateText({ input: "x" })).rejects.toBeInstanceOf(AiOutputLimitError);
  });

  it.each([
    [new Anthropic.AuthenticationError(401, undefined, "no", new Headers()), false],
    [new Anthropic.RateLimitError(429, undefined, "no", new Headers()), true],
    [new Error("socket"), true],
  ])("normaliza errores del SDK sin filtrar su mensaje (%#)", async (error, retryable) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = clientReturning(error);
    const failure = await new AnthropicAiProvider(client, "m").generateText({ input: "secreto del usuario" }).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(AiProviderError);
    expect(failure).toMatchObject({ retryable });
    expect(JSON.stringify(log.mock.calls)).not.toContain("secreto del usuario");
  });

  it("rechaza respuestas vacías o detenidas por otro motivo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(new AnthropicAiProvider(clientReturning(message("   ")).client, "m").generateText({ input: "x" })).rejects.toBeInstanceOf(AiProviderError);
    await expect(new AnthropicAiProvider(clientReturning(message("{}", "refusal")).client, "m").generateText({ input: "x" })).rejects.not.toBeInstanceOf(AiOutputLimitError);
  });
});
