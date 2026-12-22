import { describe, expect, it, vi } from "vitest";

import { AiOutputLimitError, AiProviderError } from "@/domain/ports/ai-provider";
import { PromptAnalyzerError } from "@/domain/ports/prompt-analyzer";
import { ClaudeCodeAiProvider, ClaudeCodePromptAnalyzer, createClaudeCodeAiProvider } from "@/infrastructure/ai/claude-code-adapters";
import { CLAUDE_CODE_MESSAGES, ClaudeCodeError, type ClaudeCodeOptions, type ClaudeCodeRequest } from "@/infrastructure/ai/claude-code-runner";
import { PROMPT_ANALYSIS_JSON_SCHEMA } from "@/infrastructure/ai/prompt-analysis-instructions";

const OPTIONS = { bin: "claude", model: "sonnet" };

describe("ClaudeCodeAiProvider (NEXO-AI-011)", () => {
  it("devuelve el objeto estructurado como JSON y el modelo informado", async () => {
    const run = vi.fn(async () => ({ text: "ignorado", structured: { a: 1 }, model: "claude-sonnet-5-6" }));
    const result = await new ClaudeCodeAiProvider(OPTIONS, run).generateText({ instructions: "i", input: "x", responseSchema: { type: "object" } });
    expect(result).toEqual({ text: "{\"a\":1}", providerType: "anthropic", model: "claude-sonnet-5-6" });
    expect(run).toHaveBeenCalledWith({ instructions: "i", input: "x", schema: { type: "object" } }, OPTIONS);
  });

  it("sin esquema devuelve el texto", async () => {
    const run = vi.fn(async () => ({ text: "hola", structured: undefined, model: null }));
    expect((await new ClaudeCodeAiProvider(OPTIONS, run).generateText({ input: "x" })).text).toBe("hola");
  });

  it.each([
    ["configuration", false, false],
    ["unavailable", true, false],
    ["usage_limit", true, false],
    ["invalid_response", false, false],
    ["output_limit", false, true],
  ] as const)("traduce %s", async (kind, retryable, outputLimit) => {
    const run = vi.fn(async () => { throw new ClaudeCodeError(kind, "m (revisa la configuración)"); });
    const error = await new ClaudeCodeAiProvider(OPTIONS, run).generateText({ input: "x" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(outputLimit ? AiOutputLimitError : AiProviderError);
    if (!outputLimit) expect((error as AiProviderError).retryable).toBe(retryable);
  });

  it("una respuesta vacía no es válida", async () => {
    const run = vi.fn(async () => ({ text: " ", structured: undefined, model: null }));
    await expect(new ClaudeCodeAiProvider(OPTIONS, run).generateText({ input: "x" })).rejects.toBeInstanceOf(AiProviderError);
  });

  it("un modelo con caracteres no válidos es un error de configuración", () => {
    expect(() => createClaudeCodeAiProvider({ CLAUDE_CODE_MODEL: "sonnet; rm -rf" })).toThrow(/configuración de Claude Code/);
  });
});

describe("ClaudeCodePromptAnalyzer", () => {
  it("pide el esquema del análisis y devuelve el objeto", async () => {
    const run = vi.fn(async (_request: ClaudeCodeRequest, _options: ClaudeCodeOptions) => ({ text: "", structured: { sections: [] }, model: "claude-opus-5-5" }));
    const output = await new ClaudeCodePromptAnalyzer(OPTIONS, run).analyze({ promptText: "Escribe un poema" });
    expect(output).toEqual({ providerType: "anthropic", model: "claude-opus-5-5", payload: { sections: [] } });
    expect(run.mock.calls[0]![0]).toMatchObject({ schema: PROMPT_ANALYSIS_JSON_SCHEMA });
    expect(run.mock.calls[0]![0].input).toContain("Escribe un poema");
  });

  it("sin objeto estructurado intenta leer el texto como JSON", async () => {
    const run = vi.fn(async () => ({ text: "no json", structured: undefined, model: null }));
    await expect(new ClaudeCodePromptAnalyzer(OPTIONS, run).analyze({ promptText: "x" })).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it.each([
    ["configuration", "configuration"],
    ["usage_limit", "unavailable"],
    ["output_limit", "invalid_response"],
  ] as const)("traduce %s a %s", async (kind, expected) => {
    const run = vi.fn(async () => { throw new ClaudeCodeError(kind, CLAUDE_CODE_MESSAGES.unavailable); });
    const error = await new ClaudeCodePromptAnalyzer(OPTIONS, run).analyze({ promptText: "x" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(PromptAnalyzerError);
    expect((error as PromptAnalyzerError).kind).toBe(expected);
  });
});
