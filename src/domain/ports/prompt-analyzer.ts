import type { AiProviderType } from "./ai-provider";

/**
 * Puerto del analizador de prompts (SPEC-AI-001, ADR-004).
 *
 * El dominio y la aplicación solo conocen este contrato; el adaptador concreto
 * (Anthropic) vive en infraestructura. La salida `payload` es el JSON sin
 * validar del proveedor: la aplicación lo valida con `parsePromptAnalysisResult`
 * antes de que entre al dominio.
 */
export interface PromptAnalyzerInput {
  /** Contenido de la versión que se analiza. */
  readonly promptText: string;
}

export interface PromptAnalyzerOutput {
  readonly providerType: AiProviderType;
  /** Modelo que respondió, según el proveedor. */
  readonly model: string;
  readonly payload: unknown;
}

export interface PromptAnalyzer {
  analyze(input: PromptAnalyzerInput): Promise<PromptAnalyzerOutput>;
}

/**
 * Errores normalizados del analizador:
 * - `configuration`: falta configuración o el proveedor la rechaza;
 * - `unavailable`: el proveedor no responde o devuelve un error temporal;
 * - `invalid_response`: la respuesta no es un JSON utilizable.
 * El mensaje nunca contiene la API key, el prompt ni la respuesta.
 */
export type PromptAnalyzerErrorKind = "configuration" | "unavailable" | "invalid_response";

export class PromptAnalyzerError extends Error {
  constructor(
    readonly kind: PromptAnalyzerErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "PromptAnalyzerError";
  }
}
