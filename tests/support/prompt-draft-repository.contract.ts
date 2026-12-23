import { describe, expect, it } from "vitest";
import type { PromptDraftRepository } from "@/domain/ports/prompt-draft-repository";
import type { PromptAnalysis } from "@/domain/prompt-analysis";

export function describePromptDraftRepositoryContract(label: string, setup: () => Promise<{ repository: PromptDraftRepository; analysis: PromptAnalysis }>): void {
  describe(`Contrato PromptDraftRepository: ${label}`, () => {
    it("NEXO-PROMPT-305: guarda, actualiza y recupera decisiones", async () => {
      const { repository, analysis } = await setup();
      const decision = { sectionKey: "role" as const, state: "answered" as const, selectedOptions: ["Editor"], customText: null, editedText: null };
      await repository.saveDecision(analysis, decision);
      await repository.saveDecision(analysis, { ...decision, customText: "Propio" });
      expect(await repository.listDecisions(analysis.id)).toEqual([{ ...decision, customText: "Propio" }]);
    });
    it("NEXO-PROMPT-314: rechaza opciones que no pertenecen al análisis", async () => {
      const { repository, analysis } = await setup();
      await expect(repository.saveDecision(analysis, { sectionKey: "role", state: "answered", selectedOptions: ["inexistente"], customText: null, editedText: null })).rejects.toThrow();
      expect(await repository.listDecisions(analysis.id)).toEqual([]);
    });
  });
}
