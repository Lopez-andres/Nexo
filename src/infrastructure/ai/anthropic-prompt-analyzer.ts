import Anthropic from "@anthropic-ai/sdk";

import { ConfigurationError, requireAnthropicConfiguration } from "@/config/env";
import {
  PromptAnalyzerError,
  type PromptAnalyzer,
  type PromptAnalyzerInput,
  type PromptAnalyzerOutput,
} from "@/domain/ports/prompt-analyzer";

import {
  PROMPT_ANALYSIS_JSON_SCHEMA,
  PROMPT_ANALYSIS_SYSTEM,
  promptAnalysisUserMessage,
} from "./prompt-analysis-instructions";

/** Superficie mínima del SDK que usa el adaptador (permite simularlo en pruebas). */
export interface AnthropicMessagesClient {
  readonly messages: {
    create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message>;
  };
}

// Suficiente para siete secciones con pregunta y cinco opciones; se mantiene
// por debajo del umbral en el que el SDK exige streaming.
const MAX_OUTPUT_TOKENS = 8000;
const REQUEST_TIMEOUT_MS = 60_000;

const MESSAGES = {
  configuration: "El proveedor de IA rechazó la configuración (API key o modelo).",
  unavailable: "El proveedor de IA no está disponible en este momento.",
  invalid_response: "El proveedor de IA devolvió una respuesta que no se puede interpretar.",
} as const;

/**
 * Registro mínimo: solo el tipo de fallo y el código HTTP. Nunca el prompt, la
 * respuesta, cabeceras ni mensajes del proveedor (NEXO-AI-010).
 */
function logFailure(kind: string, detail: string): void {
  console.error(`[ai] análisis con Anthropic falló (${kind}; ${detail}).`);
}

function normalizeProviderError(error: unknown): PromptAnalyzerError {
  if (error instanceof Anthropic.APIError && typeof error.status === "number") {
    const status = error.status;
    const kind = status === 401 || status === 403 || status === 404 ? "configuration" : "unavailable";
    logFailure(kind, `HTTP ${status}`);
    return new PromptAnalyzerError(kind, MESSAGES[kind]);
  }
  const name = error instanceof Anthropic.APIConnectionError ? "conexión" : error instanceof Error ? error.name : "desconocido";
  logFailure("unavailable", name);
  return new PromptAnalyzerError("unavailable", MESSAGES.unavailable);
}

function invalidResponse(detail: string): PromptAnalyzerError {
  logFailure("invalid_response", detail);
  return new PromptAnalyzerError("invalid_response", MESSAGES.invalid_response);
}

/**
 * Adaptador Anthropic Messages API del puerto `PromptAnalyzer` (ADR-004).
 * Pide salida JSON estructurada; la validación del contrato la hace la capa
 * de aplicación. No solicita ni devuelve razonamiento del modelo.
 */
export class AnthropicPromptAnalyzer implements PromptAnalyzer {
  constructor(
    private readonly client: AnthropicMessagesClient,
    private readonly model: string,
  ) {}

  async analyze(input: PromptAnalyzerInput): Promise<PromptAnalyzerOutput> {
    let response: Anthropic.Message;
    try {
      response = await this.client.messages.create({
        model: this.model,
        max_tokens: MAX_OUTPUT_TOKENS,
        system: PROMPT_ANALYSIS_SYSTEM,
        messages: [{ role: "user", content: promptAnalysisUserMessage(input.promptText) }],
        output_config: { format: { type: "json_schema", schema: PROMPT_ANALYSIS_JSON_SCHEMA } },
      });
    } catch (error) {
      throw normalizeProviderError(error);
    }

    if (response.stop_reason !== "end_turn") {
      throw invalidResponse(`stop_reason ${response.stop_reason ?? "desconocido"}`);
    }
    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");
    if (!text.trim()) throw invalidResponse("sin texto");

    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      throw invalidResponse("JSON no válido");
    }
    return { providerType: "anthropic", model: response.model, payload };
  }
}

/**
 * Crea el adaptador a partir de la configuración del servidor. Si falta
 * ANTHROPIC_API_KEY o ANTHROPIC_MODEL, lanza un error de configuración
 * accionable que nombra la variable sin incluir su valor.
 */
export function createAnthropicPromptAnalyzer(
  env?: Readonly<Record<string, string | undefined>>,
): AnthropicPromptAnalyzer {
  let configuration;
  try {
    configuration = requireAnthropicConfiguration(env);
  } catch (error) {
    if (error instanceof ConfigurationError) throw new PromptAnalyzerError("configuration", error.message);
    throw error;
  }

  const client = new Anthropic({
    // Credencial explícita: el SDK no lee otras del entorno ni de perfiles locales.
    apiKey: configuration.apiKey,
    // Host explícito: un perfil local no puede redirigir la petición.
    baseURL: configuration.baseURL ?? "https://api.anthropic.com",
    // Sin registros del SDK: con ANTHROPIC_LOG=debug registraría peticiones completas.
    logLevel: "off",
    timeout: REQUEST_TIMEOUT_MS,
  });
  return new AnthropicPromptAnalyzer(client, configuration.model);
}
