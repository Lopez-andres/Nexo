import { ValidationError } from "./errors";
import type { AiProviderType } from "./ports/ai-provider";
import type { UserId } from "./user";
import { requireNonBlank } from "./validation";

export type ProviderConnectionId = string;

declare const secretReferenceBrand: unique symbol;

/**
 * Referencia opaca a una credencial guardada en un almacén de secretos.
 * Nunca contiene la clave en texto plano. El mecanismo concreto de secretos
 * está pendiente de decisión (ver riesgos de SPEC-FOUNDATION-001), por lo que
 * todavía no existe persistencia para conexiones de proveedor.
 */
export type SecretReference = string & { readonly [secretReferenceBrand]: true };

/**
 * Conexión de un usuario con un proveedor de IA (solo contrato de dominio).
 *
 * Pendiente (SPEC): decidir si se separa la conexión configurada de la
 * credencial almacenada antes de persistir este modelo.
 */
export interface ProviderConnection {
  readonly id: ProviderConnectionId;
  readonly ownerId: UserId;
  readonly providerType: AiProviderType;
  readonly displayName: string;
  readonly secretReference: SecretReference;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

// Prefijos de claves API conocidas. Es una salvaguarda, no una garantía:
// impide que una clave pegada por error se trate como referencia.
const PLAINTEXT_KEY_PATTERNS: readonly RegExp[] = [
  /^sk-/i, // OpenAI y Anthropic (sk-ant-...)
  /^AIza/, // Google
  /^xai-/i,
  /^gsk_/i,
];

/**
 * Crea una referencia de secreto validada. Rechaza valores vacíos y valores
 * con forma de clave API. El mensaje de error nunca incluye el valor recibido.
 */
export function toSecretReference(value: string): SecretReference {
  const trimmed = requireNonBlank("secretReference", value).trim();
  if (PLAINTEXT_KEY_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    throw new ValidationError(
      "secretReference",
      "secretReference parece una clave API en texto plano. Guarda la clave en el almacén de secretos y usa su referencia.",
    );
  }
  return trimmed as SecretReference;
}
