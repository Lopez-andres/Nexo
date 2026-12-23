import { PromptProjectNotFoundError, ValidationError } from "@/domain/errors";
import type { PromptAnalysisRepository } from "@/domain/ports/prompt-analysis-repository";
import type { PromptDraftRepository } from "@/domain/ports/prompt-draft-repository";
import type { PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import { assembleDraft, pendingDecision, type ResponseLengthSetting, type SectionDecision } from "@/domain/prompt-draft";
import type { PromptAnalysis } from "@/domain/prompt-analysis";

export interface DraftWorkspace {
  readonly analysis: PromptAnalysis;
  readonly decisions: readonly SectionDecision[];
  readonly settings: ResponseLengthSetting;
}

/** Decisiones de la persona sobre cada sección del último análisis (SPEC-PROMPT-003). */
export class PromptDraftService {
  constructor(private readonly projects: PromptProjectRepository, private readonly analyses: PromptAnalysisRepository, private readonly drafts: PromptDraftRepository) {}

  async getWorkspace(projectId: string): Promise<DraftWorkspace | null> {
    if (!await this.projects.findProjectById(projectId)) throw new PromptProjectNotFoundError(projectId);
    const analysis = await this.analyses.findLatestByProject(projectId);
    if (!analysis) return null;
    const saved = await this.drafts.listDecisions(analysis.id);
    const decisions = analysis.sections.map((section) => saved.find((d) => d.sectionKey === section.key) ?? pendingDecision(section.key));
    return { analysis, decisions, settings: await this.drafts.getSettings(analysis.id) };
  }

  async saveDecision(projectId: string, analysisId: string, decision: SectionDecision): Promise<void> {
    const { analysis } = await this.requireWorkspace(projectId, analysisId);
    await this.drafts.saveDecision(analysis, decision);
  }

  async saveSettings(projectId: string, analysisId: string, settings: ResponseLengthSetting): Promise<void> {
    const { analysis } = await this.requireWorkspace(projectId, analysisId);
    await this.drafts.saveSettings(analysis, settings);
  }

  /** Borrador ordenado con las decisiones; no guarda nada ni llama a la IA. */
  async preview(projectId: string, analysisId: string): Promise<{ markdown: string; warning: boolean }> {
    const { analysis, decisions, settings } = await this.requireWorkspace(projectId, analysisId);
    return assembleDraft(analysis, decisions, settings);
  }

  private async requireWorkspace(projectId: string, analysisId: string): Promise<DraftWorkspace> {
    const workspace = await this.getWorkspace(projectId);
    if (!workspace || workspace.analysis.id !== analysisId) throw new ValidationError("analysis", "Este prompt se volvió a analizar en otra pestaña. Recarga la página para ver sus secciones.");
    return workspace;
  }
}
