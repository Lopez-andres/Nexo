import type { PromptAnalysisRepository } from "@/domain/ports/prompt-analysis-repository";
import { AI_PROVIDER_TYPES, type AiProviderType } from "@/domain/ports/ai-provider";
import {
  parsePromptAnalysisResult,
  type NewPromptAnalysis,
  type PromptAnalysis,
} from "@/domain/prompt-analysis";
import type { PromptProjectId } from "@/domain/prompt-project";
import type { PrismaClient, PromptAnalysis as DbPromptAnalysis } from "@/generated/prisma/client";

import { lockProject } from "./prisma-prompt-project-repository";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toProviderType(value: string): AiProviderType {
  if (!(AI_PROVIDER_TYPES as readonly string[]).includes(value)) {
    throw new Error("Tipo de proveedor desconocido en un análisis guardado.");
  }
  return value as AiProviderType;
}

function toAnalysis(row: DbPromptAnalysis): PromptAnalysis {
  // Lo guardado se vuelve a validar: un registro alterado no entra al dominio.
  const result = parsePromptAnalysisResult({ language: row.language, sections: row.sections });
  return {
    id: row.id,
    projectId: row.projectId,
    sourceTextId: row.sourceVersionId,
    sourceRevision: row.sourceNumber,
    providerType: toProviderType(row.providerType),
    model: row.model,
    createdAt: row.createdAt,
    ...result,
  };
}

/** Implementación PostgreSQL/Prisma del puerto de análisis. */
export class PrismaPromptAnalysisRepository implements PromptAnalysisRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(input: NewPromptAnalysis): Promise<PromptAnalysis> {
    const row = await this.prisma.$transaction(async (tx) => {
      await lockProject(tx, input.projectId);
      return tx.promptAnalysis.create({
        data: {
          projectId: input.projectId,
          sourceVersionId: input.sourceTextId,
          sourceNumber: input.sourceRevision,
          providerType: input.providerType,
          model: input.model,
          language: input.language,
          sections: input.sections.map((s) => ({ ...s, options: [...s.options] })),
        },
      });
    });
    return toAnalysis(row);
  }

  async findLatestByProject(projectId: PromptProjectId): Promise<PromptAnalysis | null> {
    if (!UUID_PATTERN.test(projectId)) return null;
    const row = await this.prisma.promptAnalysis.findFirst({
      where: { projectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return row ? toAnalysis(row) : null;
  }
}
