import type { PromptProjectService } from "@/application/prompt-project-service";
import {
  PromptProjectNotFoundError,
  PromptVersionConflictError,
  PromptVersionNotFoundError,
  ValidationError,
} from "@/domain/errors";
import type { CurrentOwnerProvider } from "@/domain/ports/current-owner";

/**
 * Lógica de las acciones del creador de prompts, independiente de Next.js
 * para poder probarla con un repositorio en memoria. Traduce errores de
 * dominio a resultados que la interfaz puede mostrar sin perder el texto del
 * usuario (NEXO-PROMPT-202 y 207).
 */

export type FieldName = "name" | "baseText" | "content";
export type FieldErrors = Partial<Record<FieldName, string>>;

export type ActionResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly kind: "validation"; readonly fieldErrors: FieldErrors }
  | { readonly ok: false; readonly kind: "not_found" | "failure"; readonly message: string };

export const FIELD_MESSAGES: Record<FieldName, string> = {
  name: "Escribe un nombre para el proyecto.",
  baseText: "Escribe o pega el prompt base. No puede estar vacío.",
  content: "El contenido de la versión no puede estar vacío.",
};

export const SAVE_FAILURE_MESSAGE =
  "No se pudo guardar. Tu texto sigue en esta pantalla: revisa la conexión e inténtalo de nuevo.";
export const NOT_FOUND_MESSAGE =
  "El proyecto o la versión ya no existe. Copia tu texto antes de salir de esta pantalla.";
export const VERSION_CONFLICT_MESSAGE =
  "La versión activa cambió desde que abriste este proyecto. Copia el texto de tu editor antes de recargar la página para no perderlo. Después revisa la versión actual y vuelve a aplicar tus cambios.";

const isBlank = (value: unknown) => typeof value !== "string" || value.trim().length === 0;

/** Validación de campos compartida por el formulario (cliente) y el servidor. */
export function validateProjectFields(input: { name: unknown; baseText: unknown }): FieldErrors {
  const errors: FieldErrors = {};
  if (isBlank(input.name)) errors.name = FIELD_MESSAGES.name;
  if (isBlank(input.baseText)) errors.baseText = FIELD_MESSAGES.baseText;
  return errors;
}

export function validateVersionContent(content: unknown): FieldErrors {
  return isBlank(content) ? { content: FIELD_MESSAGES.content } : {};
}

function toFailure(error: unknown, operation: string): ActionResult<never> {
  if (error instanceof ValidationError && error.field in FIELD_MESSAGES) {
    const field = error.field as FieldName;
    return { ok: false, kind: "validation", fieldErrors: { [field]: FIELD_MESSAGES[field] } };
  }
  if (error instanceof PromptProjectNotFoundError || error instanceof PromptVersionNotFoundError) {
    return { ok: false, kind: "not_found", message: NOT_FOUND_MESSAGE };
  }
  if (error instanceof PromptVersionConflictError) {
    return { ok: false, kind: "failure", message: VERSION_CONFLICT_MESSAGE };
  }
  // Solo el tipo de error: los mensajes de los drivers pueden contener datos de conexión.
  const kind = error instanceof Error ? error.name : "unknown";
  console.error(`[prompts] ${operation} falló (${kind}).`);
  return { ok: false, kind: "failure", message: SAVE_FAILURE_MESSAGE };
}

export interface PromptActionDependencies {
  readonly service: () => PromptProjectService;
  readonly owner: () => CurrentOwnerProvider;
}

export async function handleCreateProject(
  deps: PromptActionDependencies,
  input: { name: unknown; baseText: unknown },
): Promise<ActionResult<{ projectId: string }>> {
  const fieldErrors = validateProjectFields(input);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, kind: "validation", fieldErrors };

  try {
    const ownerId = await deps.owner().getCurrentOwnerId();
    const { project } = await deps.service().createProjectWithInitialVersion({
      ownerId,
      name: input.name as string,
      baseText: input.baseText as string,
    });
    return { ok: true, data: { projectId: project.id } };
  } catch (error) {
    return toFailure(error, "crear proyecto");
  }
}

export async function handleSaveVersion(
  deps: PromptActionDependencies,
  input: { projectId: unknown; fromVersionNumber: unknown; content: unknown },
): Promise<ActionResult<{ versionNumber: number }>> {
  const fieldErrors = validateVersionContent(input.content);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, kind: "validation", fieldErrors };

  const from = input.fromVersionNumber;
  if (typeof input.projectId !== "string" || !(from === null || Number.isInteger(from))) {
    return { ok: false, kind: "not_found", message: NOT_FOUND_MESSAGE };
  }

  try {
    const version = await deps
      .service()
      .saveNewVersion(input.projectId, from as number | null, input.content as string);
    return { ok: true, data: { versionNumber: version.number } };
  } catch (error) {
    return toFailure(error, "guardar versión");
  }
}
