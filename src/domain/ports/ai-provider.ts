/**
 * Puerto del proveedor de IA, independiente del SDK concreto.
 *
 * Las implementaciones concretas viven en infraestructura. Anthropic es el
 * primer adaptador para las operaciones de mejora de SPEC-PROMPT-005; el
 * analizador estructurado mantiene su propio puerto especializado.
 */

export const AI_PROVIDER_TYPES = ["anthropic", "openai", "google"] as const;
export type AiProviderType = (typeof AI_PROVIDER_TYPES)[number];

export interface AiTextRequest {
  /** Instrucciones de sistema o rol, si el caso de uso las necesita. */
  readonly instructions?: string;
  /** Texto de entrada principal. */
  readonly input: string;
  /** Esquema JSON que la respuesta debe cumplir, si el proveedor admite salida estructurada. */
  readonly responseSchema?: Readonly<Record<string, unknown>>;
  /** Tope de tokens de salida estimado por el caso de uso. */
  readonly maxOutputTokens?: number;
}

export interface AiTextResult {
  readonly text: string;
  readonly providerType: AiProviderType;
  /** Modelo concreto que respondió, si el proveedor lo informa. */
  readonly model?: string;
}

export interface AiRequestOptions {
  readonly signal?: AbortSignal;
}

export interface AiProvider {
  readonly type: AiProviderType;
  generateText(request: AiTextRequest, options?: AiRequestOptions): Promise<AiTextResult>;
}

/** Error normalizado de proveedor; los adaptadores no deben filtrar credenciales en él. */
export class AiProviderError extends Error {
  constructor(
    readonly providerType: AiProviderType,
    readonly retryable: boolean,
    message: string,
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

/** La respuesta pedida excede el tope de salida; reintentar igual no sirve. */
export class AiOutputLimitError extends AiProviderError {
  constructor(providerType: AiProviderType) {
    super(providerType, false, "La respuesta solicitada supera la longitud máxima de salida.");
    this.name = "AiOutputLimitError";
  }
}
