import { describe, expect, it } from "vitest";
import { assembleDraft, removeSectionsMissingFromDraft, sectionChangeInstruction, validateSectionDecision, type SectionDecision } from "../../../src/domain/prompt-draft";
import { parsePromptAnalysisResult } from "../../../src/domain/prompt-analysis";
import { validAnalysisPayload } from "../../support/analysis-fixtures";

describe("prompt draft", () => {
  const analysis = parsePromptAnalysisResult(validAnalysisPayload());
  const decisions: SectionDecision[] = analysis.sections.map((section) => ({ sectionKey: section.key, state: section.key === "task" ? "confirmed" : "omitted", selectedOptions: [], customText: null, editedText: null }));
  it("NEXO-PROMPT-309, 311: deterministic Spanish and English markdown", () => {
    const es = assembleDraft(analysis, decisions);
    expect(es.markdown).toBe("## Tarea\n\nResumir el artículo en tres viñetas.\n");
    expect(assembleDraft(analysis, decisions)).toEqual(es);
    expect(assembleDraft({ ...analysis, language: "en" }, decisions).markdown).toBe("## Task\n\nResumir el artículo en tres viñetas.\n");
  });
  it("resolves the primary language subcode case-insensitively", () => {
    expect(assembleDraft({ ...analysis, language: "es-CO" }, decisions).markdown).toBe("## Tarea\n\nResumir el artículo en tres viñetas.\n");
    expect(assembleDraft({ ...analysis, language: "ES" }, decisions).markdown).toBe("## Tarea\n\nResumir el artículo en tres viñetas.\n");
    expect(assembleDraft({ ...analysis, language: "fr" }, decisions).markdown).toBe("## Task\n\nResumir el artículo en tres viñetas.\n");
  });
  it("NEXO-PROMPT-304, 317: rejects empty and oversized answers", () => {
    const decision = { ...decisions[0]!, state: "answered" as const };
    expect(() => validateSectionDecision(analysis.sections[0]!, decision)).toThrow();
    expect(() => validateSectionDecision(analysis.sections[0]!, { ...decision, customText: "a".repeat(4001) })).toThrow("1 caracteres");
  });
  it("NEXO-PROMPT-310: keeps selected options in analysis order and custom text last", () => {
    const changed = decisions.map((d) => d.sectionKey === "role" ? { ...d, state: "answered" as const, selectedOptions: ["Analista", "Editor"], customText: "Otro" } : d);
    expect(assembleDraft(analysis, changed).markdown).toContain("## Rol\n\n- Editor\n- Analista\n- Otro");
  });
  it("NEXO-PROMPT-312: blocks all omitted or pending decisions", () => {
    expect(() => assembleDraft(analysis, decisions.map((d) => ({ ...d, state: "omitted" as const })))).toThrow();
    expect(() => assembleDraft(analysis, decisions.map((d) => ({ ...d, state: "pending" as const })))).toThrow();
  });
  it("NEXO-PROMPT-318: warns on long markdown without blocking", () => {
    const changed = decisions.map((d) => d.sectionKey === "role" || d.sectionKey === "audience" || d.sectionKey === "context" || d.sectionKey === "examples" ? { ...d, state: "answered" as const, customText: "a".repeat(4000) } : d);
    expect(assembleDraft(analysis, changed).warning).toBe(true);
  });
  it("NEXO-PROMPT-607: la instrucción de una sección contiene solo su respuesta", () => {
    const role = analysis.sections[0]!;
    const answered = { ...decisions[0]!, state: "answered" as const, selectedOptions: ["Editor"], customText: "Con humor" };
    const change = sectionChangeInstruction({ label: "Rol", section: role, decision: answered });
    expect(change).toContain("solo lo relativo a «Rol»");
    expect(change).toContain("- Editor\n- Con humor");
    expect(change).toContain("editado a mano");
    expect(change).not.toMatch(/Tres viñetas/);
    expect(sectionChangeInstruction({ label: "Rol", section: role, decision: decisions[0]! })).toMatch(/^Quita del prompt la sección «Rol»/);
  });
});

describe("secciones omitidas en el texto de la IA (NEXO-PROMPT-011)", () => {
  const draft = "## Tarea\n\nResumir.\n";
  it("reconoce la misma sección aunque la IA escriba el encabezado en otro idioma", () => {
    expect(removeSectionsMissingFromDraft("## Task\n\nSummarize.\n\n## Role\n\nEditor.", draft)).toBe("## Task\n\nSummarize.\n");
  });
});
