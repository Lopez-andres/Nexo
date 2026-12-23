import { PromptProjectNotFoundError } from "@/domain/errors";
import type { ProjectWithText, PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import { MAX_SAVED_PROMPTS, validateNewPromptProject, type PromptProject, type PromptProjectId } from "@/domain/prompt-project";
import { validatePromptTextUpdate, type CurrentPromptText, type PromptTextUpdate } from "@/domain/prompt-text";
import { deriveTitle } from "@/domain/prompt-title";

/**
 * Casos de uso de los prompts guardados (SPEC-PROMPT-006): cada uno tiene un
 * solo texto vigente. Depende solo del puerto de persistencia, por lo que
 * funciona igual con Prisma o en memoria.
 */
export class PromptProjectService {
  constructor(private readonly repository: PromptProjectRepository) {}

  /**
   * Crea el prompt con el texto exacto de la persona y un título provisional.
   * Conserva los más recientes y borra los que exceden el límite (NEXO-PROMPT-614).
   */
  async createProject(input: { readonly ownerId: string; readonly baseText: string }): Promise<ProjectWithText> {
    const name = typeof input.baseText === "string" ? deriveTitle(input.baseText) : "";
    return this.repository.createProject(validateNewPromptProject({ ...input, name }));
  }

  /** Prompts guardados del propietario, del más reciente al más antiguo (NEXO-UI-017). */
  async listRecentProjects(ownerId: string): Promise<PromptProject[]> {
    return this.repository.listRecentProjects(ownerId, MAX_SAVED_PROMPTS);
  }

  /** Prompt con su texto vigente. */
  async getProject(projectId: PromptProjectId): Promise<ProjectWithText> {
    const project = await this.repository.findProjectById(projectId);
    const text = project && await this.repository.findCurrentText(projectId);
    if (!project || !text) throw new PromptProjectNotFoundError(projectId);
    return { project, text };
  }

  /**
   * Reemplaza el texto vigente. Rechaza con `PromptTextConflictError` si otra
   * pestaña guardó después de `expectedRevision` (NEXO-PROMPT-605).
   */
  async saveText(input: PromptTextUpdate, expectedRevision: number): Promise<CurrentPromptText> {
    return this.repository.saveCurrentText(validatePromptTextUpdate(input), expectedRevision);
  }
}
