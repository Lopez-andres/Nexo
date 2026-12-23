import Anthropic from "@anthropic-ai/sdk";

import { ConfigurationError, requireAnthropicConfiguration } from "@/config/env";
import { AiOutputLimitError, AiProviderError, type AiProvider, type AiTextRequest, type AiTextResult } from "@/domain/ports/ai-provider";

export interface AnthropicTextClient {
  readonly messages: { create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> };
}

const DEFAULT_OUTPUT_TOKENS = 8000;
/** Por debajo del umbral (~21 333) en el que el SDK exige streaming. */
export const MAX_OUTPUT_TOKENS = 20_000;
/** Una salida de 20 000 tokens puede tardar varios minutos. */
const REQUEST_TIMEOUT_MS = 300_000;

function logFailure(kind: string, detail: string): void {
  console.error(`[ai] solicitud al proveedor falló (${kind}; ${detail}).`);
}

function normalizeProviderError(error: unknown): AiProviderError {
  if (error instanceof Anthropic.APIError && typeof error.status === "number") {
    const status = error.status;
    const kind = status === 401 || status === 403 || status === 404 ? "configuration" : "unavailable";
    logFailure(kind, `HTTP ${status}`);
    return new AiProviderError("anthropic", kind === "unavailable", kind === "configuration"
      ? "El proveedor de IA rechazó la configuración (API key o modelo)."
      : "El proveedor de IA no está disponible en este momento.");
  }
  if (error instanceof ConfigurationError) return new AiProviderError("anthropic", false, error.message);
  const name = error instanceof Error ? error.name : "desconocido";
  logFailure("unavailable", name);
  return new AiProviderError("anthropic", true, "El proveedor de IA no está disponible en este momento.");
}

export class AnthropicAiProvider implements AiProvider {
  readonly type = "anthropic" as const;
  constructor(private readonly client: AnthropicTextClient, private readonly model: string) {}

  async generateText(request: AiTextRequest): Promise<AiTextResult> {
    let response: Anthropic.Message;
    try {
      response = await this.client.messages.create({
        model: this.model,
        max_tokens: Math.min(request.maxOutputTokens ?? DEFAULT_OUTPUT_TOKENS, MAX_OUTPUT_TOKENS),
        system: request.instructions ?? "Devuelve una respuesta breve y útil.",
        messages: [{ role: "user", content: request.input }],
        ...(request.responseSchema
          ? { output_config: { format: { type: "json_schema" as const, schema: request.responseSchema as Record<string, unknown> } } }
          : {}),
      });
    } catch (error) { throw normalizeProviderError(error); }

    if (response.stop_reason === "max_tokens") {
      logFailure("output_limit", "stop_reason max_tokens");
      throw new AiOutputLimitError("anthropic");
    }
    if (response.stop_reason !== "end_turn") {
      logFailure("invalid_response", `stop_reason ${response.stop_reason ?? "desconocido"}`);
      throw new AiProviderError("anthropic", false, "El proveedor devolvió una respuesta que no se puede interpretar.");
    }
    const text = response.content.filter((block): block is Anthropic.TextBlock => block.type === "text").map((block) => block.text).join("");
    if (!text.trim()) {
      logFailure("invalid_response", "sin texto");
      throw new AiProviderError("anthropic", false, "El proveedor devolvió una respuesta que no se puede interpretar.");
    }
    return { text, providerType: "anthropic", model: response.model };
  }
}

export function createAnthropicAiProvider(env?: Readonly<Record<string, string | undefined>>): AnthropicAiProvider {
  let configuration;
  try { configuration = requireAnthropicConfiguration(env); }
  catch (error) {
    if (error instanceof ConfigurationError) throw new AiProviderError("anthropic", false, `La configuración de Anthropic no es válida. ${error.message}`);
    throw error;
  }
  const client = new Anthropic({
    apiKey: configuration.apiKey,
    baseURL: configuration.baseURL ?? "https://api.anthropic.com",
    logLevel: "off",
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: 0,
  });
  return new AnthropicAiProvider(client, configuration.model);
}
