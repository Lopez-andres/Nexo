import type { NewPromptProject, PromptProject, PromptProjectId } from "../prompt-project";
import type { CurrentPromptText, PromptTextUpdate } from "../prompt-text";

export interface ProjectWithText {
  readonly project: PromptProject;
  readonly text: CurrentPromptText;
}

/**
 * Puerto de persistencia de prompts.
 *
 * Contrato que toda implementación debe cumplir (verificado por
 * `tests/support/prompt-project-repository.contract.ts`):
 * - `createProject` guarda el prompt y su texto de forma atómica y, en la misma
 *   operación, borra los prompts del propietario que quedan fuera de los
 *   `MAX_SAVED_PROMPTS` con actividad más reciente, con todos sus datos. Si algo
 *   falla no se crea ni se borra nada;
 * - cada prompt tiene un solo texto vigente: `saveCurrentText` lo reemplaza y
 *   sube su `revision` en uno. Si `expectedRevision` ya no es la vigente, lanza
 *   `PromptTextConflictError` y no cambia nada;
 * - si al guardar solo cambia el límite de palabras, el análisis de esa revisión
 *   pasa a la nueva: sigue vigente (NEXO-PROMPT-706). La implementación en
 *   memoria no guarda análisis, así que lo comprueba la prueba de integración;
 * - guardar el texto o registrar actividad mueve el prompt al principio del
 *   historial; leer o renombrar, no;
 * - `baseText` nunca cambia: es el prompt original;
 * - `listRecentProjects` devuelve solo prompts del propietario indicado, por
 *   última actividad (`updatedAt`) descendente y limitados a `limit`.
 *
 * Las implementaciones no comprueban de quién es un prompt al buscarlo por su
 * id: eso lo hace `OwnedPromptProjects`, que envuelve a la que se use.
 */
export interface PromptProjectRepository {
  createProject(input: NewPromptProject): Promise<ProjectWithText>;
  findProjectById(id: PromptProjectId): Promise<PromptProject | null>;
  findCurrentText(projectId: PromptProjectId): Promise<CurrentPromptText | null>;
  saveCurrentText(input: PromptTextUpdate, expectedRevision: number): Promise<CurrentPromptText>;
  renameProject(projectId: PromptProjectId, name: string): Promise<void>;
  recordActivity(projectId: PromptProjectId): Promise<void>;
  listRecentProjects(ownerId: string, limit: number): Promise<PromptProject[]>;
}
