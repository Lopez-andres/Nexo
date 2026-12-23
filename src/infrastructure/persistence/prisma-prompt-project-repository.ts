import { PromptProjectNotFoundError, PromptTextConflictError } from "@/domain/errors";
import type { ProjectWithText, PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import { MAX_SAVED_PROMPTS, type NewPromptProject, type PromptProject, type PromptProjectId } from "@/domain/prompt-project";
import { FIRST_REVISION, type CurrentPromptText, type PromptTextSource, type PromptTextUpdate } from "@/domain/prompt-text";
import { onlyWordLimitChanged } from "@/domain/response-word-limit";
import {
  PromptVersionSource as DbTextSource,
  type Prisma,
  type PrismaClient,
  type PromptProject as DbPromptProject,
  type PromptVersion as DbPromptText,
} from "@/generated/prisma/client";

const SOURCE_TO_DB: Record<PromptTextSource, DbTextSource> = {
  manual: DbTextSource.MANUAL,
  guided: DbTextSource.GUIDED,
};

const SOURCE_FROM_DB: Record<DbTextSource, PromptTextSource> = {
  [DbTextSource.MANUAL]: "manual",
  [DbTextSource.GUIDED]: "guided",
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

function toText(row: DbPromptText): CurrentPromptText {
  return {
    id: row.id,
    projectId: row.projectId,
    revision: row.number,
    content: row.content,
    source: SOURCE_FROM_DB[row.source],
  };
}

// Los identificadores son UUID en PostgreSQL: un id con otro formato no puede
// existir, así que se responde "no encontrado" sin consultar (evita P2023).
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: string) => UUID_PATTERN.test(value);

/**
 * Bloquea la fila del prompt hasta el final de la transacción. Todas las
 * escrituras empiezan por aquí: se ejecutan de una en una por prompt, siempre
 * en el mismo orden, y no coinciden con su borrado por el límite de prompts.
 */
export async function lockProject(tx: Prisma.TransactionClient, projectId: PromptProjectId): Promise<void> {
  if (!isUuid(projectId)) throw new PromptProjectNotFoundError(projectId);
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM prompt_projects WHERE id = ${projectId}::uuid FOR UPDATE`;
  if (locked.length === 0) throw new PromptProjectNotFoundError(projectId);
}

/** Borra, con todos sus datos, los prompts que quedan fuera del límite (NEXO-PROMPT-614). */
async function deleteOldestBeyondLimit(tx: Prisma.TransactionClient, ownerId: string, newProjectId: PromptProjectId): Promise<void> {
  // Con las filas bloqueadas, ninguna otra escritura cambia cuáles son los más recientes.
  await tx.$queryRaw`SELECT id FROM prompt_projects WHERE owner_id = ${ownerId}::uuid ORDER BY id FOR UPDATE`;
  const expired = await tx.promptProject.findMany({
    where: { ownerId, id: { not: newProjectId } },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    skip: MAX_SAVED_PROMPTS - 1,
    select: { id: true },
  });
  if (expired.length === 0) return;

  const ofExpired = { projectId: { in: expired.map((project) => project.id) } };
  // Bloquear los análisis impide que una decisión se guarde mientras se borran.
  await tx.$queryRaw`SELECT id FROM prompt_analyses WHERE project_id = ANY(${ofExpired.projectId.in}::uuid[]) ORDER BY id FOR UPDATE`;
  await tx.promptDraftSettings.deleteMany({ where: { analysis: ofExpired } });
  await tx.promptSectionDecision.deleteMany({ where: { analysis: ofExpired } });
  await tx.promptAnalysis.deleteMany({ where: ofExpired });
  await tx.promptVersion.deleteMany({ where: ofExpired });
  await tx.promptProject.deleteMany({ where: { id: ofExpired.projectId } });
}

/** Implementación PostgreSQL/Prisma del puerto de prompts. */
export class PrismaPromptProjectRepository implements PromptProjectRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createProject(input: NewPromptProject): Promise<ProjectWithText> {
    const { versions, ...row } = await this.prisma.$transaction(async (tx) => {
      // Las creaciones de una persona van de una en una: dos a la vez no dejan 11 prompts.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${input.ownerId}::uuid FOR UPDATE`;
      const created = await tx.promptProject.create({
        data: {
          ownerId: input.ownerId,
          name: input.name,
          baseText: input.baseText,
          versions: { create: { number: FIRST_REVISION, content: input.baseText, source: DbTextSource.MANUAL } },
        },
        include: { versions: true },
      });
      await deleteOldestBeyondLimit(tx, input.ownerId, created.id);
      return created;
    });
    const text = versions[0];
    if (!text) throw new Error("El texto no se creó junto al prompt.");
    return { project: toProject(row), text: toText(text) };
  }

  async findProjectById(id: PromptProjectId): Promise<PromptProject | null> {
    if (!isUuid(id)) return null;
    const row = await this.prisma.promptProject.findUnique({ where: { id } });
    return row ? toProject(row) : null;
  }

  async findCurrentText(projectId: PromptProjectId): Promise<CurrentPromptText | null> {
    if (!isUuid(projectId)) return null;
    const row = await this.prisma.promptVersion.findFirst({ where: { projectId }, orderBy: { number: "desc" } });
    return row ? toText(row) : null;
  }

  async saveCurrentText(input: PromptTextUpdate, expectedRevision: number): Promise<CurrentPromptText> {
    const row = await this.prisma.$transaction(async (tx) => {
      await lockProject(tx, input.projectId);
      const current = await tx.promptVersion.findFirst({
        where: { projectId: input.projectId },
        orderBy: { number: "desc" },
        select: { id: true, number: true, content: true },
      });
      if (current?.number !== expectedRevision) throw new PromptTextConflictError();
      await tx.promptProject.update({ where: { id: input.projectId }, data: { updatedAt: new Date() } });
      if (onlyWordLimitChanged(current.content, input.content)) {
        await tx.promptAnalysis.updateMany({
          where: { projectId: input.projectId, sourceNumber: expectedRevision },
          data: { sourceNumber: expectedRevision + 1 },
        });
      }
      return tx.promptVersion.update({
        where: { id: current.id },
        data: { number: expectedRevision + 1, content: input.content, source: SOURCE_TO_DB[input.source] },
      });
    });
    return toText(row);
  }

  /** SQL directo: Prisma movería `updated_at`, y poner título no es actividad. */
  async renameProject(projectId: PromptProjectId, name: string): Promise<void> {
    if (!isUuid(projectId)) throw new PromptProjectNotFoundError(projectId);
    const updated = await this.prisma.$executeRaw`UPDATE prompt_projects SET name = ${name} WHERE id = ${projectId}::uuid`;
    if (updated === 0) throw new PromptProjectNotFoundError(projectId);
  }

  async recordActivity(projectId: PromptProjectId): Promise<void> {
    if (!isUuid(projectId)) throw new PromptProjectNotFoundError(projectId);
    const { count } = await this.prisma.promptProject.updateMany({ where: { id: projectId }, data: { updatedAt: new Date() } });
    if (count === 0) throw new PromptProjectNotFoundError(projectId);
  }

  async listRecentProjects(ownerId: string, limit: number): Promise<PromptProject[]> {
    if (!isUuid(ownerId) || limit < 1) return [];
    const rows = await this.prisma.promptProject.findMany({
      where: { ownerId },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take: limit,
    });
    return rows.map(toProject);
  }
}
