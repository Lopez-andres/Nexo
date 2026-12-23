import { PromptProjectNotFoundError } from "@/domain/errors";
import type { CurrentOwnerProvider } from "@/domain/ports/current-owner";
import type { ProjectWithText, PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import type { NewPromptProject, PromptProject, PromptProjectId } from "@/domain/prompt-project";
import type { CurrentPromptText, PromptTextUpdate } from "@/domain/prompt-text";
import type { UserId } from "@/domain/user";

/**
 * Prompts de quien tiene la sesión (NEXO-AUTH-007). Envuelve el repositorio para
 * que ningún caso de uso pueda leer ni cambiar un prompt ajeno: para la persona,
 * un prompt de otra cuenta no existe. Sin sesión, toda operación falla.
 */
export class OwnedPromptProjects implements PromptProjectRepository {
  constructor(private readonly projects: PromptProjectRepository, private readonly owner: CurrentOwnerProvider) {}

  async createProject(input: NewPromptProject): Promise<ProjectWithText> {
    return this.projects.createProject({ ...input, ownerId: await this.owner.getCurrentOwnerId() });
  }

  async findProjectById(id: PromptProjectId): Promise<PromptProject | null> {
    const ownerId = await this.owner.getCurrentOwnerId();
    const project = await this.projects.findProjectById(id);
    return project?.ownerId === ownerId ? project : null;
  }

  async findCurrentText(projectId: PromptProjectId): Promise<CurrentPromptText | null> {
    return await this.findProjectById(projectId) ? this.projects.findCurrentText(projectId) : null;
  }

  async saveCurrentText(input: PromptTextUpdate, expectedRevision: number): Promise<CurrentPromptText> {
    await this.require(input.projectId);
    return this.projects.saveCurrentText(input, expectedRevision);
  }

  async renameProject(projectId: PromptProjectId, name: string): Promise<void> {
    await this.require(projectId);
    return this.projects.renameProject(projectId, name);
  }

  async recordActivity(projectId: PromptProjectId): Promise<void> {
    await this.require(projectId);
    return this.projects.recordActivity(projectId);
  }

  async listRecentProjects(_ownerId: UserId, limit: number): Promise<PromptProject[]> {
    return this.projects.listRecentProjects(await this.owner.getCurrentOwnerId(), limit);
  }

  private async require(projectId: PromptProjectId): Promise<void> {
    if (!await this.findProjectById(projectId)) throw new PromptProjectNotFoundError(projectId);
  }
}
