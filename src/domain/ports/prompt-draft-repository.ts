import type { PromptAnalysis } from "../prompt-analysis";
import type { ResponseLengthSetting, SectionDecision } from "../prompt-draft";

export interface PromptDraftRepository {
  listDecisions(analysisId: string): Promise<SectionDecision[]>;
  saveDecision(analysis: PromptAnalysis, decision: SectionDecision): Promise<void>;
  getSettings(analysisId: string): Promise<ResponseLengthSetting>;
  saveSettings(analysis: PromptAnalysis, settings: ResponseLengthSetting): Promise<void>;
}
