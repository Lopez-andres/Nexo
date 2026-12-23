import type { UserId } from "./user";
import { ValidationError } from "./errors";
import { MAX_PROMPT_TEXT_LENGTH } from "./prompt-text";
import { requireNonBlank, toStorableText } from "./validation";

export type PromptProjectId = string;

/**
 * Proyecto de prompt: unidad principal de trabajo.
 *
 * Reglas (SPEC-FOUNDATION-001 y SPEC-PROMPT-006):
 * - pertenece a un usuario propietario (`ownerId`);
 * - conserva su `baseText`: guardar el texto vigente nunca lo reemplaza;
 * - `updatedAt` es la última actividad: crear, editar o analizar.
 */
export interface PromptProject {
  readonly id: PromptProjectId;
  readonly ownerId: UserId;
  readonly name: string;
  readonly baseText: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Prompts que se conservan por persona (NEXO-PROMPT-614). */
export const MAX_SAVED_PROMPTS = 10;

export interface NewPromptProject {
  readonly ownerId: UserId;
  readonly name: string;
  readonly baseText: string;
}

/**
 * Valida los datos de un proyecto nuevo. El nombre se recorta; el texto base
 * se conserva exactamente como lo escribió el usuario.
 */
export function validateNewPromptProject(input: NewPromptProject): NewPromptProject {
  const baseText = toStorableText(requireNonBlank("baseText", input.baseText));
  if (baseText.length > MAX_PROMPT_TEXT_LENGTH) {
    throw new ValidationError("baseText", `El prompt admite como máximo ${MAX_PROMPT_TEXT_LENGTH} caracteres.`);
  }
  return {
    ownerId: requireNonBlank("ownerId", input.ownerId),
    name: toStorableText(requireNonBlank("name", input.name)).trim(),
    baseText: requireNonBlank("baseText", baseText),
  };
}
