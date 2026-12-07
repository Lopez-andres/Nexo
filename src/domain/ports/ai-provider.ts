/**
 * Puerto del proveedor de IA (contrato PROVISIONAL).
 *
 * Representa a cualquier proveedor sin importar su SDK. No hay ninguna
 * implementación en esta fase: el proveedor inicial y el contrato definitivo
 * de análisis se decidirán antes de implementar funciones con IA
 * (ver riesgos de SPEC-FOUNDATION-001).
 */

export const AI_PROVIDER_TYPES = ["anthropic", "openai", "google"] as const;
export type AiProviderType = (typeof AI_PROVIDER_TYPES)[number];

export interface AiTextRequest {
  /** Instrucciones de sistema o rol, si el caso de uso las necesita. */
  readonly instructions?: string;
  /** Texto de entrada principal. */
  readonly input: string;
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
