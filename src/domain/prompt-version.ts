import { ValidationError } from "./errors";
import type { PromptProjectId } from "./prompt-project";
import { requireNonBlank } from "./validation";

export type PromptVersionId = string;

/**
 * Origen de una versión. Por ahora solo existe `manual` (contenido escrito o
 * editado por el usuario). Los orígenes asistidos por IA se añadirán cuando su
 * especificación esté aprobada.
 */
export const PROMPT_VERSION_SOURCES = ["manual", "guided"] as const;
export type PromptVersionSource = (typeof PROMPT_VERSION_SOURCES)[number];

/**
 * Versión inmutable de un proyecto.
 *
 * Reglas (SPEC-FOUNDATION-001):
 * - `number` es incremental dentro del proyecto y empieza en 1;
 * - una versión no se edita: modificarla crea una versión nueva.
 */
export interface PromptVersion {
  readonly id: PromptVersionId;
  readonly projectId: PromptProjectId;
  readonly number: number;
  readonly content: string;
  readonly source: PromptVersionSource;
  readonly createdAt: Date;
}

export interface NewPromptVersion {
  readonly projectId: PromptProjectId;
  readonly content: string;
  readonly source: PromptVersionSource;
}

export const FIRST_VERSION_NUMBER = 1;

export function isPromptVersionSource(value: string): value is PromptVersionSource {
  return (PROMPT_VERSION_SOURCES as readonly string[]).includes(value);
}

export function validateNewPromptVersion(input: NewPromptVersion): NewPromptVersion {
  if (!isPromptVersionSource(input.source)) {
    throw new ValidationError("source", `Origen de versión no admitido: "${input.source}".`);
  }
  return {
    projectId: requireNonBlank("projectId", input.projectId),
    content: requireNonBlank("content", input.content),
    source: input.source,
  };
}

/** Siguiente número de versión a partir del último existente (o ninguno). */
export function nextVersionNumber(latest: number | null): number {
  return latest === null ? FIRST_VERSION_NUMBER : latest + 1;
}
