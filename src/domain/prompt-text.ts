import { ValidationError } from "./errors";
import type { PromptProjectId } from "./prompt-project";
import { requireNonBlank, toStorableText } from "./validation";

/**
 * Origen del texto: `manual` mientras lo escribe la persona; `guided` desde que
 * la IA lo escribe con las respuestas de las secciones, también si después se retoca.
 */
export const PROMPT_TEXT_SOURCES = ["manual", "guided"] as const;
export type PromptTextSource = (typeof PROMPT_TEXT_SOURCES)[number];

/** Límite del texto de un prompt (SPEC-PROMPT-006). */
export const MAX_PROMPT_TEXT_LENGTH = 60_000;

/**
 * Texto vigente de un prompt: el único que se conserva (ADR-008).
 *
 * `revision` es un contador interno que sube con cada guardado y permite
 * detectar que otra pestaña guardó antes. Nunca se muestra.
 */
export interface CurrentPromptText {
  readonly id: string;
  readonly projectId: PromptProjectId;
  readonly revision: number;
  readonly content: string;
  readonly source: PromptTextSource;
}

export interface PromptTextUpdate {
  readonly projectId: PromptProjectId;
  readonly content: string;
  readonly source: PromptTextSource;
}

export const FIRST_REVISION = 1;

export function isPromptTextSource(value: unknown): value is PromptTextSource {
  return typeof value === "string" && (PROMPT_TEXT_SOURCES as readonly string[]).includes(value);
}

/** Valida un guardado. El contenido se conserva exactamente como se escribió. */
export function validatePromptTextUpdate(input: PromptTextUpdate): PromptTextUpdate {
  if (!isPromptTextSource(input.source)) {
    throw new ValidationError("source", `Origen del texto no admitido: "${String(input.source)}".`);
  }
  const content = requireNonBlank("content", toStorableText(requireNonBlank("content", input.content)));
  if (content.length > MAX_PROMPT_TEXT_LENGTH) {
    throw new ValidationError("content", `El prompt admite como máximo ${MAX_PROMPT_TEXT_LENGTH} caracteres.`);
  }
  return { projectId: requireNonBlank("projectId", input.projectId), content, source: input.source };
}
