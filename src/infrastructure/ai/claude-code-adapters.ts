import { ConfigurationError, requireClaudeCodeConfiguration } from "@/config/env";
import { AiOutputLimitError, AiProviderError, type AiProvider, type AiTextRequest, type AiTextResult } from "@/domain/ports/ai-provider";
import { PromptAnalyzerError, type PromptAnalyzer, type PromptAnalyzerInput, type PromptAnalyzerOutput } from "@/domain/ports/prompt-analyzer";

import { ClaudeCodeError, runClaudeCode, type ClaudeCodeOptions, type ClaudeCodeRequest, type ClaudeCodeResult } from "./claude-code-runner";
import { PROMPT_ANALYSIS_JSON_SCHEMA, PROMPT_ANALYSIS_SYSTEM, promptAnalysisUserMessage } from "./prompt-analysis-instructions";

/**
 * Adaptadores de los puertos de IA sobre el CLI local de Claude Code
 * (ADR-007). El modelo sigue siendo de Anthropic: se informa como
 * `providerType = "anthropic"`; solo cambia la vía de acceso.
 */

export type ClaudeCodeRun = (request: ClaudeCodeRequest, options: ClaudeCodeOptions) => Promise<ClaudeCodeResult>;

const DEFAULT_INSTRUCTIONS = "Devuelve una respuesta breve y útil.";
const MODEL_LABEL = "claude-code";

/** Con esquema, la respuesta es el objeto validado por el CLI, serializado como JSON. */
function responseText(result: ClaudeCodeResult, structured: boolean): string {
  if (structured && result.structured !== undefined && result.structured !== null) return JSON.stringify(result.structured);
  return result.text;
}

export class ClaudeCodeAiProvider implements AiProvider {
  readonly type = "anthropic" as const;
  constructor(private readonly options: ClaudeCodeOptions, private readonly run: ClaudeCodeRun = runClaudeCode) {}

  async generateText(request: AiTextRequest): Promise<AiTextResult> {
    let result: ClaudeCodeResult;
    try {
      result = await this.run({ instructions: request.instructions ?? DEFAULT_INSTRUCTIONS, input: request.input, schema: request.responseSchema }, this.options);
    } catch (error) {
      if (!(error instanceof ClaudeCodeError)) throw new AiProviderError("anthropic", true, "El proveedor de IA no está disponible en este momento.");
      if (error.kind === "output_limit") throw new AiOutputLimitError("anthropic");
      // `unavailable` y el límite de uso se pueden reintentar más tarde.
      throw new AiProviderError("anthropic", error.kind === "unavailable" || error.kind === "usage_limit", error.message);
    }
    const text = responseText(result, Boolean(request.responseSchema));
    if (!text.trim()) throw new AiProviderError("anthropic", false, "El proveedor devolvió una respuesta que no se puede interpretar.");
    return { text, providerType: "anthropic", model: result.model ?? this.options.model ?? MODEL_LABEL };
  }
}

export class ClaudeCodePromptAnalyzer implements PromptAnalyzer {
  constructor(private readonly options: ClaudeCodeOptions, private readonly run: ClaudeCodeRun = runClaudeCode) {}

  async analyze(input: PromptAnalyzerInput): Promise<PromptAnalyzerOutput> {
    let result: ClaudeCodeResult;
    try {
      result = await this.run({
        instructions: PROMPT_ANALYSIS_SYSTEM,
        input: promptAnalysisUserMessage(input.promptText),
        schema: PROMPT_ANALYSIS_JSON_SCHEMA,
      }, this.options);
    } catch (error) {
      if (!(error instanceof ClaudeCodeError)) throw new PromptAnalyzerError("unavailable", "El proveedor de IA no está disponible en este momento.");
      const kind = error.kind === "configuration" ? "configuration" : error.kind === "invalid_response" || error.kind === "output_limit" ? "invalid_response" : "unavailable";
      throw new PromptAnalyzerError(kind, error.message);
    }
    let payload = result.structured;
    if (payload === undefined || payload === null) {
      try { payload = JSON.parse(result.text); }
      catch { throw new PromptAnalyzerError("invalid_response", "El proveedor de IA devolvió una respuesta que no se puede interpretar."); }
    }
    return { providerType: "anthropic", model: result.model ?? this.options.model ?? MODEL_LABEL, payload };
  }
}

function options(env?: Readonly<Record<string, string | undefined>>): ClaudeCodeOptions {
  const configuration = requireClaudeCodeConfiguration(env);
  return { bin: configuration.bin, model: configuration.model, env: env ?? process.env };
}

export function createClaudeCodeAiProvider(env?: Readonly<Record<string, string | undefined>>): ClaudeCodeAiProvider {
  try { return new ClaudeCodeAiProvider(options(env)); }
  catch (error) {
    if (error instanceof ConfigurationError) throw new AiProviderError("anthropic", false, `La configuración de Claude Code no es válida. ${error.message}`);
    throw error;
  }
}

export function createClaudeCodePromptAnalyzer(env?: Readonly<Record<string, string | undefined>>): ClaudeCodePromptAnalyzer {
  try { return new ClaudeCodePromptAnalyzer(options(env)); }
  catch (error) {
    if (error instanceof ConfigurationError) throw new PromptAnalyzerError("configuration", error.message);
    throw error;
  }
}
