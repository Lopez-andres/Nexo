import { describe, expect, it } from "vitest";
import { handleSaveDecision, handleSaveSettings } from "@/app/prompts/draft-handlers";
import { PromptDraftService } from "@/application/prompt-draft-service";
import { ValidationError } from "@/domain/errors";

describe("draft handlers", () => {
  it("NEXO-PROMPT-304, 317: returns actionable validation errors", async () => {
    const service = { saveDecision: async () => { throw new ValidationError("text", "Reduzca el texto en 1 caracteres."); } } as unknown as PromptDraftService;
    expect(await handleSaveDecision(() => service, { projectId: "p", analysisId: "a", decision: { sectionKey: "role", state: "answered", selectedOptions: [], customText: null, editedText: null } })).toEqual({ ok: false, message: "Reduzca el texto en 1 caracteres." });
  });
  it("NEXO-PROMPT-314, 321: hides internal failure details", async () => {
    const service = { saveSettings: async () => { throw new Error("secret user content"); } } as unknown as PromptDraftService;
    const result = await handleSaveSettings(() => service, { projectId: "p", analysisId: "a", settings: { maxWords: 20, excludeStructured: true } });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain("secret user content");
  });
});
