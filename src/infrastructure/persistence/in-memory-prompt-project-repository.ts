import { randomUUID } from "node:crypto";

import { PromptProjectNotFoundError, PromptVersionConflictError } from "@/domain/errors";
import type {
  ProjectWithInitialVersion,
  PromptProjectRepository,
  RecentPromptProject,
} from "@/domain/ports/prompt-project-repository";
import type { NewPromptProject, PromptProject, PromptProjectId } from "@/domain/prompt-project";
import { nextVersionNumber, type NewPromptVersion, type PromptVersion } from "@/domain/prompt-version";

/**
 * Implementación en memoria del puerto. Sirve para pruebas unitarias rápidas
 * y debe cumplir el mismo contrato que la implementación con PostgreSQL.
 * No se usa como almacenamiento de la aplicación.
 */
export class InMemoryPromptProjectRepository implements PromptProjectRepository {
  private readonly projects = new Map<PromptProjectId, PromptProject>();
  private readonly versions = new Map<PromptProjectId, PromptVersion[]>();

  constructor(private readonly clock: () => Date = () => new Date()) {}

  async createProject(input: NewPromptProject): Promise<PromptProject> {
    const now = this.clock();
    const project: PromptProject = Object.freeze({
      id: randomUUID(),
      ownerId: input.ownerId,
      name: input.name,
      baseText: input.baseText,
      createdAt: now,
      updatedAt: now,
    });
    this.projects.set(project.id, project);
    this.versions.set(project.id, []);
    return project;
  }

  async createProjectWithInitialVersion(input: NewPromptProject): Promise<ProjectWithInitialVersion> {
    const project = await this.createProject(input);
    const initialVersion = await this.appendVersion({
      projectId: project.id,
      content: project.baseText,
      source: "manual",
    });
    return { project, initialVersion };
  }

  async findProjectById(id: PromptProjectId): Promise<PromptProject | null> {
    return this.projects.get(id) ?? null;
  }

  async appendVersion(input: NewPromptVersion): Promise<PromptVersion> {
    const existing = this.versions.get(input.projectId);
    if (!existing) throw new PromptProjectNotFoundError(input.projectId);

    const latest = existing.at(-1)?.number ?? null;
    const version: PromptVersion = Object.freeze({
      id: randomUUID(),
      projectId: input.projectId,
      number: nextVersionNumber(latest),
      content: input.content,
      source: input.source,
      createdAt: this.clock(),
    });
    existing.push(version);
    return version;
  }

  async findVersion(projectId: PromptProjectId, number: number): Promise<PromptVersion | null> {
    return this.versions.get(projectId)?.find((version) => version.number === number) ?? null;
  }

  async appendVersionAfter(input: NewPromptVersion, expectedVersionNumber: number): Promise<PromptVersion> {
    const existing = this.versions.get(input.projectId);
    if (!existing) throw new PromptProjectNotFoundError(input.projectId);
    if (existing.at(-1)?.number !== expectedVersionNumber) throw new PromptVersionConflictError();
    return this.appendVersion(input);
  }

  async listVersions(projectId: PromptProjectId): Promise<PromptVersion[]> {
    return [...(this.versions.get(projectId) ?? [])];
  }

  async listRecentProjects(ownerId: string, limit: number): Promise<RecentPromptProject[]> {
    if (limit < 1) return [];
    return [...this.projects.values()]
      .filter((project) => project.ownerId === ownerId)
      .map((project) => {
        const versions = this.versions.get(project.id) ?? [];
        return { project, versionCount: versions.length, lastActivityAt: versions.at(-1)?.createdAt ?? project.createdAt };
      })
      .sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime())
      .slice(0, limit);
  }
}
