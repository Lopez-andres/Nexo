import { randomUUID } from "node:crypto";

import type { PromptAnalysisRepository } from "@/domain/ports/prompt-analysis-repository";
import type { NewPromptAnalysis, PromptAnalysis } from "@/domain/prompt-analysis";
import type { PromptProjectId } from "@/domain/prompt-project";

/** Implementación en memoria para pruebas; cumple el mismo contrato que Prisma. */
export class InMemoryPromptAnalysisRepository implements PromptAnalysisRepository {
  private readonly analyses: PromptAnalysis[] = [];

  async save(input: NewPromptAnalysis): Promise<PromptAnalysis> {
    const analysis: PromptAnalysis = Object.freeze({
      id: randomUUID(),
      projectId: input.projectId,
      sourceTextId: input.sourceTextId,
      sourceRevision: input.sourceRevision,
      providerType: input.providerType,
      model: input.model,
      language: input.language,
      sections: input.sections.map((section) => ({ ...section, options: [...section.options] })),
      createdAt: new Date(),
    });
    this.analyses.push(analysis);
    return analysis;
  }

  async findLatestByProject(projectId: PromptProjectId): Promise<PromptAnalysis | null> {
    return this.analyses.filter((a) => a.projectId === projectId).at(-1) ?? null;
  }
}
