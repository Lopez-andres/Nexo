import { ValidationError } from "@/domain/errors";
import type { PromptDraftRepository } from "@/domain/ports/prompt-draft-repository";
import type { PromptAnalysis } from "@/domain/prompt-analysis";
import { validateSectionDecision, type SectionDecision } from "@/domain/prompt-draft";

export class InMemoryPromptDraftRepository implements PromptDraftRepository {
  private readonly decisions = new Map<string, Map<string, SectionDecision>>();
  async listDecisions(id: string): Promise<SectionDecision[]> { return [...(this.decisions.get(id)?.values() ?? [])].map((d) => ({ ...d, selectedOptions: [...d.selectedOptions] })); }
  async saveDecision(analysis: PromptAnalysis, decision: SectionDecision): Promise<void> {
    const section = analysis.sections.find((s) => s.key === decision.sectionKey);
    if (!section) throw new ValidationError("sectionKey", "La sección no pertenece al análisis.");
    validateSectionDecision(section, decision);
    const entries = this.decisions.get(analysis.id) ?? new Map<string, SectionDecision>();
    entries.set(decision.sectionKey, { ...decision, selectedOptions: [...decision.selectedOptions] });
    this.decisions.set(analysis.id, entries);
  }
}
