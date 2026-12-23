import { ValidationError } from "@/domain/errors";
import type { PromptDraftRepository } from "@/domain/ports/prompt-draft-repository";
import { parsePromptAnalysisResult, type PromptAnalysis, type PromptSectionKey } from "@/domain/prompt-analysis";
import { validateSectionDecision, type SectionDecision, type SectionDecisionState } from "@/domain/prompt-draft";
import type { PrismaClient } from "@/generated/prisma/client";

export class PrismaPromptDraftRepository implements PromptDraftRepository {
  constructor(private readonly prisma: PrismaClient) {}
  async listDecisions(analysisId: string): Promise<SectionDecision[]> {
    const rows = await this.prisma.promptSectionDecision.findMany({ where: { analysisId } });
    return rows.map((r) => ({ sectionKey: r.sectionKey as PromptSectionKey, state: r.state as SectionDecisionState, selectedOptions: Array.isArray(r.selectedOptions) ? r.selectedOptions as string[] : [], customText: r.customText, editedText: r.editedText }));
  }
  async saveDecision(analysis: PromptAnalysis, decision: SectionDecision): Promise<void> {
    const row = await this.prisma.promptAnalysis.findUnique({ where: { id: analysis.id } });
    if (!row || row.projectId !== analysis.projectId) throw new ValidationError("analysis", "El análisis no está disponible.");
    const section = parsePromptAnalysisResult({ language: row.language, sections: row.sections }).sections.find((s) => s.key === decision.sectionKey);
    if (!section) throw new ValidationError("sectionKey", "La sección no pertenece al análisis.");
    validateSectionDecision(section, decision);
    const data = { state: decision.state, selectedOptions: [...decision.selectedOptions], customText: decision.customText, editedText: decision.editedText };
    await this.prisma.promptSectionDecision.upsert({ where: { analysisId_sectionKey: { analysisId: analysis.id, sectionKey: decision.sectionKey } }, create: { analysisId: analysis.id, sectionKey: decision.sectionKey, ...data }, update: data });
  }
}
