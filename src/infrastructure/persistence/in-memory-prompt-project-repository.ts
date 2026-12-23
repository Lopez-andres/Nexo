import { randomUUID } from "node:crypto";

import { PromptProjectNotFoundError, PromptTextConflictError } from "@/domain/errors";
import type { ProjectWithText, PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import { MAX_SAVED_PROMPTS, type NewPromptProject, type PromptProject, type PromptProjectId } from "@/domain/prompt-project";
import { FIRST_REVISION, type CurrentPromptText, type PromptTextUpdate } from "@/domain/prompt-text";

/**
 * Implementación en memoria del puerto. Sirve para pruebas unitarias rápidas
 * y debe cumplir el mismo contrato que la implementación con PostgreSQL.
 * No se usa como almacenamiento de la aplicación.
 */
export class InMemoryPromptProjectRepository implements PromptProjectRepository {
  /** En orden de actividad: el último es el más reciente. */
  private readonly projects = new Map<PromptProjectId, PromptProject>();
  private readonly texts = new Map<PromptProjectId, CurrentPromptText>();

  constructor(private readonly clock: () => Date = () => new Date()) {}

  async createProject(input: NewPromptProject): Promise<ProjectWithText> {
    const now = this.clock();
    const project: PromptProject = Object.freeze({ id: randomUUID(), ...input, createdAt: now, updatedAt: now });
    const text: CurrentPromptText = Object.freeze({
      id: randomUUID(), projectId: project.id, revision: FIRST_REVISION, content: input.baseText, source: "manual",
    });
    this.projects.set(project.id, project);
    this.texts.set(project.id, text);
    for (const { id } of this.ofOwner(input.ownerId).slice(MAX_SAVED_PROMPTS)) {
      this.projects.delete(id);
      this.texts.delete(id);
    }
    return { project, text };
  }

  async findProjectById(id: PromptProjectId): Promise<PromptProject | null> {
    return this.projects.get(id) ?? null;
  }

  async findCurrentText(projectId: PromptProjectId): Promise<CurrentPromptText | null> {
    return this.texts.get(projectId) ?? null;
  }

  async saveCurrentText(input: PromptTextUpdate, expectedRevision: number): Promise<CurrentPromptText> {
    const current = this.texts.get(input.projectId);
    if (!current) throw new PromptProjectNotFoundError(input.projectId);
    if (current.revision !== expectedRevision) throw new PromptTextConflictError();
    const next: CurrentPromptText = Object.freeze({ ...current, ...input, revision: expectedRevision + 1 });
    this.texts.set(input.projectId, next);
    await this.recordActivity(input.projectId);
    return next;
  }

  async renameProject(projectId: PromptProjectId, name: string): Promise<void> {
    this.projects.set(projectId, Object.freeze({ ...this.require(projectId), name }));
  }

  async recordActivity(projectId: PromptProjectId): Promise<void> {
    const project = this.require(projectId);
    this.projects.delete(projectId);
    this.projects.set(projectId, Object.freeze({ ...project, updatedAt: this.clock() }));
  }

  async listRecentProjects(ownerId: string, limit: number): Promise<PromptProject[]> {
    return this.ofOwner(ownerId).slice(0, Math.max(0, limit));
  }

  private require(projectId: PromptProjectId): PromptProject {
    const project = this.projects.get(projectId);
    if (!project) throw new PromptProjectNotFoundError(projectId);
    return project;
  }

  /** Del más reciente al más antiguo. */
  private ofOwner(ownerId: string): PromptProject[] {
    return [...this.projects.values()].filter((project) => project.ownerId === ownerId).reverse();
  }
}
