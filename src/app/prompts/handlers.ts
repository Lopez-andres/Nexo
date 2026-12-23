import type { PromptProjectService } from "@/application/prompt-project-service";
import { PromptProjectNotFoundError, PromptTextConflictError, UnauthenticatedError, ValidationError } from "@/domain/errors";
import type { CurrentOwnerProvider } from "@/domain/ports/current-owner";
import { MAX_PROMPT_TEXT_LENGTH, type PromptTextSource } from "@/domain/prompt-text";

import { SESSION_EXPIRED_MESSAGE } from "../_components/session-expired";

/**
 * Lógica de las acciones del creador de prompts, independiente de Next.js
 * para poder probarla con un repositorio en memoria. Traduce errores de
 * dominio a resultados que la interfaz puede mostrar sin perder el texto de la
 * persona (NEXO-PROMPT-202, 604 y 605).
 */

/** Texto guardado con su revisión: lo que la hoja necesita para seguir editando. */
export interface SavedText {
  readonly content: string;
  readonly revision: number;
  readonly source: PromptTextSource;
}

export type ActionFailure = { readonly ok: false; readonly kind: "validation" | "not_found" | "failure"; readonly message: string };
export type CreateResult = { readonly ok: true; readonly data: { readonly projectId: string; readonly title: string } } | ActionFailure;
export type SaveResult =
  | { readonly ok: true; readonly data: { readonly revision: number } }
  | { readonly ok: false; readonly kind: "conflict"; readonly current: SavedText }
  | ActionFailure;

const limit = MAX_PROMPT_TEXT_LENGTH.toLocaleString("es");

export const EMPTY_PROMPT_MESSAGE = "Escribe o pega tu prompt. No puede estar vacío.";
export const EMPTY_TEXT_MESSAGE = "Un prompt vacío no se guarda. Se conserva el último texto guardado.";
export const TOO_LONG_MESSAGE = `El prompt supera los ${limit} caracteres. Acórtalo para poder guardarlo.`;
export const SAVE_FAILURE_MESSAGE =
  "No se pudo guardar. Tu texto sigue en esta pantalla: revisa la conexión e inténtalo de nuevo.";
export const NOT_FOUND_MESSAGE =
  "Este prompt ya no existe. Copia tu texto antes de salir de esta pantalla.";

function toFailure(error: unknown, operation: string, emptyMessage: string): ActionFailure {
  if (error instanceof ValidationError) {
    // Solo hay dos motivos: está vacío o es demasiado largo.
    return { ok: false, kind: "validation", message: error.message.includes("máximo") ? TOO_LONG_MESSAGE : emptyMessage };
  }
  if (error instanceof PromptProjectNotFoundError) return { ok: false, kind: "not_found", message: NOT_FOUND_MESSAGE };
  if (error instanceof UnauthenticatedError) return { ok: false, kind: "failure", message: SESSION_EXPIRED_MESSAGE };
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
  input: { baseText: unknown },
): Promise<CreateResult> {
  if (typeof input.baseText !== "string" || !input.baseText.trim()) {
    return { ok: false, kind: "validation", message: EMPTY_PROMPT_MESSAGE };
  }
  try {
    const ownerId = await deps.owner().getCurrentOwnerId();
    const { project } = await deps.service().createProject({ ownerId, baseText: input.baseText });
    return { ok: true, data: { projectId: project.id, title: project.name } };
  } catch (error) {
    return toFailure(error, "crear prompt", EMPTY_PROMPT_MESSAGE);
  }
}

export async function handleSaveText(
  deps: Pick<PromptActionDependencies, "service">,
  input: { projectId: unknown; content: unknown; source: unknown; expectedRevision: unknown },
): Promise<SaveResult> {
  const { projectId, content, expectedRevision } = input;
  if (typeof projectId !== "string" || !Number.isInteger(expectedRevision)) {
    return { ok: false, kind: "not_found", message: NOT_FOUND_MESSAGE };
  }
  if (typeof content !== "string") return { ok: false, kind: "validation", message: EMPTY_TEXT_MESSAGE };
  const source: PromptTextSource = input.source === "guided" ? "guided" : "manual";

  try {
    const service = deps.service();
    try {
      const saved = await service.saveText({ projectId, content, source }, expectedRevision as number);
      return { ok: true, data: { revision: saved.revision } };
    } catch (error) {
      if (!(error instanceof PromptTextConflictError)) throw error;
      const { text } = await service.getProject(projectId);
      return { ok: false, kind: "conflict", current: { content: text.content, revision: text.revision, source: text.source } };
    }
  } catch (error) {
    return toFailure(error, "guardar prompt", EMPTY_TEXT_MESSAGE);
  }
}
