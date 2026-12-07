import type { UserId } from "./user";
import { requireNonBlank } from "./validation";

export type PromptProjectId = string;

/**
 * Proyecto de prompt: unidad principal de trabajo.
 *
 * Reglas (SPEC-FOUNDATION-001):
 * - pertenece a un usuario propietario (`ownerId`);
 * - conserva su `baseText`: crear versiones nunca lo reemplaza.
 */
export interface PromptProject {
  readonly id: PromptProjectId;
  readonly ownerId: UserId;
  readonly name: string;
  readonly baseText: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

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
  return {
    ownerId: requireNonBlank("ownerId", input.ownerId),
    name: requireNonBlank("name", input.name).trim(),
    baseText: requireNonBlank("baseText", input.baseText),
  };
}
