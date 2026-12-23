import type { PromptAnalysis } from "../prompt-analysis";
import type { SectionDecision } from "../prompt-draft";

export interface PromptDraftRepository {
  listDecisions(analysisId: string): Promise<SectionDecision[]>;
  saveDecision(analysis: PromptAnalysis, decision: SectionDecision): Promise<void>;
}
