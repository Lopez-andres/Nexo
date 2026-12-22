import { PromptProjectNotFoundError, PromptVersionConflictError } from "@/domain/errors";
import type {
  ProjectWithInitialVersion,
  PromptProjectRepository,
  RecentPromptProject,
} from "@/domain/ports/prompt-project-repository";
import type { NewPromptProject, PromptProject, PromptProjectId } from "@/domain/prompt-project";
import {
  FIRST_VERSION_NUMBER,
  nextVersionNumber,
  type NewPromptVersion,
  type PromptVersion,
  type PromptVersionSource,
} from "@/domain/prompt-version";
import {
  PromptVersionSource as DbPromptVersionSource,
  type PrismaClient,
  type PromptProject as DbPromptProject,
  type PromptVersion as DbPromptVersion,
} from "@/generated/prisma/client";

const SOURCE_TO_DB: Record<PromptVersionSource, DbPromptVersionSource> = {
  manual: DbPromptVersionSource.MANUAL,
  guided: DbPromptVersionSource.GUIDED,
};

const SOURCE_FROM_DB: Record<DbPromptVersionSource, PromptVersionSource> = {
  [DbPromptVersionSource.MANUAL]: "manual",
  [DbPromptVersionSource.GUIDED]: "guided",
};

function toProject(row: DbPromptProject): PromptProject {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    baseText: row.baseText,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toVersion(row: DbPromptVersion): PromptVersion {
  return {
    id: row.id,
    projectId: row.projectId,
    number: row.number,
    content: row.content,
    source: SOURCE_FROM_DB[row.source],
    createdAt: row.createdAt,
  };
}

// Los identificadores son UUID en PostgreSQL: un id con otro formato no puede
// existir, así que se responde "no encontrado" sin consultar (evita P2023).
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: string) => UUID_PATTERN.test(value);

/** Implementación PostgreSQL/Prisma del puerto de proyectos. */
export class PrismaPromptProjectRepository implements PromptProjectRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createProject(input: NewPromptProject): Promise<PromptProject> {
    const row = await this.prisma.promptProject.create({
      data: { ownerId: input.ownerId, name: input.name, baseText: input.baseText },
    });
    return toProject(row);
  }

  /** Escritura anidada: Prisma crea proyecto y versión 1 en una sola transacción. */
  async createProjectWithInitialVersion(input: NewPromptProject): Promise<ProjectWithInitialVersion> {
    const { versions, ...row } = await this.prisma.promptProject.create({
      data: {
        ownerId: input.ownerId,
        name: input.name,
        baseText: input.baseText,
        versions: {
          create: {
            number: FIRST_VERSION_NUMBER,
            content: input.baseText,
            source: DbPromptVersionSource.MANUAL,
          },
        },
      },
      include: { versions: true },
    });
    const initial = versions[0];
    if (!initial) throw new Error("La versión inicial no se creó junto al proyecto.");
    return { project: toProject(row), initialVersion: toVersion(initial) };
  }

  async findProjectById(id: PromptProjectId): Promise<PromptProject | null> {
    if (!isUuid(id)) return null;
    const row = await this.prisma.promptProject.findUnique({ where: { id } });
    return row ? toProject(row) : null;
  }

  /**
   * Calcula el siguiente número dentro de una transacción que bloquea la fila
   * del proyecto (`FOR UPDATE`): las escrituras concurrentes sobre el mismo
   * proyecto se serializan y obtienen números consecutivos. La restricción
   * única (project_id, number) queda como garantía adicional en la base.
   */
  async appendVersion(input: NewPromptVersion): Promise<PromptVersion> {
    if (!isUuid(input.projectId)) throw new PromptProjectNotFoundError(input.projectId);

    const row = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM prompt_projects WHERE id = ${input.projectId}::uuid FOR UPDATE`;
      if (locked.length === 0) throw new PromptProjectNotFoundError(input.projectId);

      const latest = await tx.promptVersion.aggregate({
        where: { projectId: input.projectId },
        _max: { number: true },
      });

      return tx.promptVersion.create({
        data: {
          projectId: input.projectId,
          number: nextVersionNumber(latest._max.number),
          content: input.content,
          source: SOURCE_TO_DB[input.source],
        },
      });
    });
    return toVersion(row);
  }

  async appendVersionAfter(input: NewPromptVersion, expectedVersionNumber: number): Promise<PromptVersion> {
    if (!isUuid(input.projectId)) throw new PromptProjectNotFoundError(input.projectId);
    const row = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM prompt_projects WHERE id = ${input.projectId}::uuid FOR UPDATE`;
      if (!locked.length) throw new PromptProjectNotFoundError(input.projectId);
      const latest = await tx.promptVersion.aggregate({ where: { projectId: input.projectId }, _max: { number: true } });
      if (latest._max.number !== expectedVersionNumber) throw new PromptVersionConflictError();
      return tx.promptVersion.create({ data: { projectId: input.projectId, number: expectedVersionNumber + 1, content: input.content, source: SOURCE_TO_DB[input.source] } });
    });
    return toVersion(row);
  }

  async findVersion(projectId: PromptProjectId, number: number): Promise<PromptVersion | null> {
    if (!isUuid(projectId) || !Number.isInteger(number)) return null;
    const row = await this.prisma.promptVersion.findUnique({
      where: { projectId_number: { projectId, number } },
    });
    return row ? toVersion(row) : null;
  }

  async listVersions(projectId: PromptProjectId): Promise<PromptVersion[]> {
    if (!isUuid(projectId)) return [];
    const rows = await this.prisma.promptVersion.findMany({
      where: { projectId },
      orderBy: { number: "asc" },
    });
    return rows.map(toVersion);
  }

  async listRecentProjects(ownerId: string, limit: number): Promise<RecentPromptProject[]> {
    if (!isUuid(ownerId) || limit < 1) return [];
    const rows = await this.prisma.promptProject.findMany({
      where: { ownerId },
      include: {
        _count: { select: { versions: true } },
        versions: { orderBy: { number: "desc" }, take: 1, select: { createdAt: true } },
      },
    });
    return rows
      .map(({ _count, versions, ...row }) => ({
        project: toProject(row),
        versionCount: _count.versions,
        lastActivityAt: versions[0]?.createdAt ?? row.createdAt,
      }))
      .sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime())
      .slice(0, limit);
  }
}
