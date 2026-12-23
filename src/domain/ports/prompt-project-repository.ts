import type { NewPromptProject, PromptProject, PromptProjectId } from "../prompt-project";
import type { NewPromptVersion, PromptVersion } from "../prompt-version";

export interface ProjectWithInitialVersion {
  readonly project: PromptProject;
  readonly initialVersion: PromptVersion;
}

/** Resumen de un proyecto para la lista de recientes (SPEC-UI-001). */
export interface RecentPromptProject {
  readonly project: PromptProject;
  readonly versionCount: number;
  /** Fecha de la versión más reciente, o de creación si no tiene versiones. */
  readonly lastActivityAt: Date;
}

/**
 * Puerto de persistencia de proyectos de prompt.
 *
 * Contrato que toda implementación debe cumplir (verificado por
 * `tests/support/prompt-project-repository.contract.ts`):
 * - `createProjectWithInitialVersion` guarda el proyecto y su versión 1 de forma
 *   atómica: la versión usa el texto base exacto y `source = manual`; si algo
 *   falla no queda ni el proyecto ni la versión;
 * - `appendVersion` asigna el siguiente número de forma atómica, empezando en 1,
 *   y lanza `PromptProjectNotFoundError` si el proyecto no existe;
 * - las versiones son inmutables: el puerto no ofrece operaciones para
 *   editarlas ni borrarlas;
 * - crear versiones no modifica `baseText` del proyecto;
 * - `listVersions` devuelve las versiones en orden ascendente de número;
 * - `listRecentProjects` devuelve solo proyectos del propietario indicado,
 *   ordenados por última actividad descendente y limitados a `limit`.
 *
 * Pendiente: cuando exista autenticación, las consultas deberán limitarse al
 * propietario del proyecto.
 */
export interface PromptProjectRepository {
  createProject(input: NewPromptProject): Promise<PromptProject>;
  createProjectWithInitialVersion(input: NewPromptProject): Promise<ProjectWithInitialVersion>;
  findProjectById(id: PromptProjectId): Promise<PromptProject | null>;
  appendVersion(input: NewPromptVersion): Promise<PromptVersion>;
  appendVersionAfter(input: NewPromptVersion, expectedVersionNumber: number): Promise<PromptVersion>;
  findVersion(projectId: PromptProjectId, number: number): Promise<PromptVersion | null>;
  listVersions(projectId: PromptProjectId): Promise<PromptVersion[]>;
  listRecentProjects(ownerId: string, limit: number): Promise<RecentPromptProject[]>;
}
