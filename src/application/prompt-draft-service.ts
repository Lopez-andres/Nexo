import { PromptProjectNotFoundError, PromptVersionConflictError, ValidationError } from "@/domain/errors";
import type { PromptAnalysisRepository } from "@/domain/ports/prompt-analysis-repository";
import type { PromptDraftRepository } from "@/domain/ports/prompt-draft-repository";
import type { PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import { assembleDraft, type ResponseLengthSetting, type SectionDecision } from "@/domain/prompt-draft";
import type { PromptAnalysis } from "@/domain/prompt-analysis";

export interface DraftWorkspace {
  analysis: PromptAnalysis;
  activeVersionNumber: number;
  stale: boolean;
  decisions: SectionDecision[];
  settings: ResponseLengthSetting;
}

export class PromptDraftService {
  constructor(private readonly projects: PromptProjectRepository, private readonly analyses: PromptAnalysisRepository, private readonly drafts: PromptDraftRepository) {}
  async getWorkspace(projectId: string): Promise<DraftWorkspace | null> {
    if (!await this.projects.findProjectById(projectId)) throw new PromptProjectNotFoundError(projectId);
    const analysis = await this.analyses.findLatestByProject(projectId);
    if (!analysis) return null;
    const active = (await this.projects.listVersions(projectId)).at(-1);
    if (!active) throw new ValidationError("version", "Guarde una versión antes de continuar.");
    const saved = await this.drafts.listDecisions(analysis.id);
    const decisions = analysis.sections.map((section) => saved.find((d) => d.sectionKey === section.key) ?? { sectionKey: section.key, state: "pending" as const, selectedOptions: [], customText: null, editedText: null });
    return { analysis, activeVersionNumber: active.number, stale: active.id !== analysis.sourceVersionId, decisions, settings: await this.drafts.getSettings(analysis.id) };
  }
  private async requireWorkspace(projectId: string, analysisId: string): Promise<DraftWorkspace> {
    const workspace = await this.getWorkspace(projectId);
    if (!workspace || workspace.analysis.id !== analysisId) throw new ValidationError("analysis", "El análisis cambió. Recargue el proyecto.");
    return workspace;
  }
  async saveDecision(projectId: string, analysisId: string, decision: SectionDecision): Promise<void> {
    const workspace = await this.requireWorkspace(projectId, analysisId);
    await this.drafts.saveDecision(workspace.analysis, decision);
  }
  async saveSettings(projectId: string, analysisId: string, settings: ResponseLengthSetting): Promise<void> {
    const workspace = await this.requireWorkspace(projectId, analysisId);
    await this.drafts.saveSettings(workspace.analysis, settings);
  }
  async preview(projectId: string, analysisId: string): Promise<{ markdown: string; warning: boolean }> {
    const workspace = await this.requireWorkspace(projectId, analysisId);
    if (workspace.stale) throw new PromptVersionConflictError();
    return assembleDraft(workspace.analysis, workspace.decisions, workspace.settings);
  }
  async generateDraft(projectId: string, expectedActiveVersionNumber: number, expectedMarkdown?: string) {
    const workspace = await this.getWorkspace(projectId);
    if (!workspace) throw new ValidationError("analysis", "Analice el prompt antes de generar un borrador.");
    if (workspace.stale || workspace.activeVersionNumber !== expectedActiveVersionNumber) throw new PromptVersionConflictError();
    const { markdown } = assembleDraft(workspace.analysis, workspace.decisions, workspace.settings);
    if (expectedMarkdown !== undefined && expectedMarkdown !== markdown) throw new ValidationError("preview", "Las decisiones cambiaron. Revise nuevamente la vista previa.");
    return this.projects.appendVersionAfter({ projectId, content: markdown, source: "guided" }, expectedActiveVersionNumber);
  }
}
