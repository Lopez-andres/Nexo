import { PromptProjectNotFoundError, PromptVersionNotFoundError } from "@/domain/errors";
import type {
  ProjectWithInitialVersion,
  PromptProjectRepository,
  RecentPromptProject,
} from "@/domain/ports/prompt-project-repository";
import {
  validateNewPromptProject,
  type NewPromptProject,
  type PromptProject,
  type PromptProjectId,
} from "@/domain/prompt-project";
import {
  validateNewPromptVersion,
  type PromptVersion,
  type PromptVersionSource,
} from "@/domain/prompt-version";

/** Vista de trabajo de un proyecto (SPEC-PROMPT-002). */
export interface PromptWorkspace {
  readonly project: PromptProject;
  /** Historial en orden ascendente de número. */
  readonly versions: readonly PromptVersion[];
  /** Versión activa: la más reciente. `null` solo si el proyecto no tiene versiones. */
  readonly activeVersion: PromptVersion | null;
}

/**
 * Casos de uso de proyectos y versiones. Depende solo del puerto de
 * persistencia, por lo que funciona igual con Prisma o en memoria.
 */
export class PromptProjectService {
  constructor(private readonly repository: PromptProjectRepository) {}

  // `async` garantiza que los errores de validación se entreguen como promesa
  // rechazada y no como excepción síncrona.
  async createProject(input: NewPromptProject): Promise<PromptProject> {
    return this.repository.createProject(validateNewPromptProject(input));
  }

  /**
   * Crea el proyecto y su versión manual v1 con el texto base exacto, de forma
   * atómica (NEXO-PROMPT-203).
   */
  async createProjectWithInitialVersion(input: NewPromptProject): Promise<ProjectWithInitialVersion> {
    return this.repository.createProjectWithInitialVersion(validateNewPromptProject(input));
  }

  /** Proyectos con actividad más reciente del propietario (NEXO-UI-003). */
  async listRecentProjects(ownerId: string, limit = 5): Promise<RecentPromptProject[]> {
    return this.repository.listRecentProjects(ownerId, Math.max(0, Math.min(limit, 20)));
  }

  /** Proyecto, historial y versión activa (NEXO-PROMPT-204 y 206). */
  async getWorkspace(projectId: PromptProjectId): Promise<PromptWorkspace> {
    const project = await this.getProject(projectId);
    const versions = await this.repository.listVersions(projectId);
    return { project, versions, activeVersion: versions.at(-1) ?? null };
  }

  /**
   * Guarda el contenido editado como versión nueva (NEXO-PROMPT-205). Si se
   * indica la versión de origen, debe existir; ninguna versión se modifica.
   */
  async saveNewVersion(
    projectId: PromptProjectId,
    fromVersionNumber: number | null,
    content: string,
  ): Promise<PromptVersion> {
    return fromVersionNumber === null
      ? this.addVersion(projectId, content, "manual")
      : this.reviseVersion(projectId, fromVersionNumber, content);
  }

  async getProject(projectId: PromptProjectId): Promise<PromptProject> {
    const project = await this.repository.findProjectById(projectId);
    if (!project) throw new PromptProjectNotFoundError(projectId);
    return project;
  }

  /** Crea una versión nueva; el texto base del proyecto no cambia (NEXO-FOUNDATION-003). */
  async addVersion(
    projectId: PromptProjectId,
    content: string,
    source: PromptVersionSource = "manual",
  ): Promise<PromptVersion> {
    return this.repository.appendVersion(validateNewPromptVersion({ projectId, content, source }));
  }

  /**
   * Modifica el contenido de una versión existente creando otra versión.
   * La versión original permanece intacta y recuperable (NEXO-FOUNDATION-004).
   */
  async reviseVersion(
    projectId: PromptProjectId,
    fromVersionNumber: number,
    newContent: string,
  ): Promise<PromptVersion> {
    const original = await this.repository.findVersion(projectId, fromVersionNumber);
    if (!original) throw new PromptVersionNotFoundError(projectId, fromVersionNumber);
    return this.repository.appendVersionAfter(
      validateNewPromptVersion({ projectId, content: newContent, source: "manual" }),
      fromVersionNumber,
    );
  }

  async getVersion(projectId: PromptProjectId, number: number): Promise<PromptVersion> {
    const version = await this.repository.findVersion(projectId, number);
    if (!version) throw new PromptVersionNotFoundError(projectId, number);
    return version;
  }

  async listVersions(projectId: PromptProjectId): Promise<PromptVersion[]> {
    return this.repository.listVersions(projectId);
  }
}
