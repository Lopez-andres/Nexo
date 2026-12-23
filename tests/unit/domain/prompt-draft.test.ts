import { describe, expect, it } from "vitest";
import { assembleDraft, sectionChangeInstruction, validateSectionDecision, type SectionDecision } from "../../../src/domain/prompt-draft";
import { parsePromptAnalysisResult } from "../../../src/domain/prompt-analysis";
import { validAnalysisPayload } from "../../support/analysis-fixtures";

describe("prompt draft", () => {
  const analysis = parsePromptAnalysisResult(validAnalysisPayload());
  const decisions: SectionDecision[] = analysis.sections.map((section) => ({ sectionKey: section.key, state: section.key === "task" ? "confirmed" : "omitted", selectedOptions: [], customText: null, editedText: null }));
  const settings = { maxWords: null, excludeStructured: true };
  it("NEXO-PROMPT-309, 311: deterministic Spanish and English markdown", () => {
    const es = assembleDraft(analysis, decisions, settings);
    expect(es.markdown).toBe("## Tarea\n\nResumir el artículo en tres viñetas.\n");
    expect(assembleDraft(analysis, decisions, settings)).toEqual(es);
    expect(assembleDraft({ ...analysis, language: "en" }, decisions, settings).markdown).toBe("## Task\n\nResumir el artículo en tres viñetas.\n");
  });
  it("resolves the primary language subcode case-insensitively", () => {
    expect(assembleDraft({ ...analysis, language: "es-CO" }, decisions, settings).markdown).toBe("## Tarea\n\nResumir el artículo en tres viñetas.\n");
    expect(assembleDraft({ ...analysis, language: "ES" }, decisions, settings).markdown).toBe("## Tarea\n\nResumir el artículo en tres viñetas.\n");
    expect(assembleDraft({ ...analysis, language: "fr" }, decisions, settings).markdown).toBe("## Task\n\nResumir el artículo en tres viñetas.\n");
  });
  it("NEXO-PROMPT-304, 317: rejects empty and oversized answers", () => {
    const decision = { ...decisions[0]!, state: "answered" as const };
    expect(() => validateSectionDecision(analysis.sections[0]!, decision)).toThrow();
    expect(() => validateSectionDecision(analysis.sections[0]!, { ...decision, customText: "a".repeat(4001) })).toThrow("1 caracteres");
  });
  it("NEXO-PROMPT-319, 320, 321, 322: validates and includes optional length", () => {
    expect(assembleDraft(analysis, decisions, { maxWords: 1000, excludeStructured: true }).markdown).toContain("La respuesta no debe superar las 1000 palabras. El código, el JSON y las tablas no cuentan para este límite.");
    expect(assembleDraft(analysis, decisions, { maxWords: 1000, excludeStructured: false }).markdown).not.toContain("El código");
    expect(() => assembleDraft(analysis, decisions, { maxWords: 49, excludeStructured: false })).toThrow();
  });
  it("NEXO-PROMPT-310: keeps selected options in analysis order and custom text last", () => {
    const changed = decisions.map((d) => d.sectionKey === "role" ? { ...d, state: "answered" as const, selectedOptions: ["Analista", "Editor"], customText: "Otro" } : d);
    expect(assembleDraft(analysis, changed, settings).markdown).toContain("## Rol\n\n- Editor\n- Analista\n- Otro");
  });
  it("NEXO-PROMPT-312: blocks all omitted or pending decisions", () => {
    expect(() => assembleDraft(analysis, decisions.map((d) => ({ ...d, state: "omitted" as const })), settings)).toThrow();
    expect(() => assembleDraft(analysis, decisions.map((d) => ({ ...d, state: "pending" as const })), settings)).toThrow();
  });
  it("NEXO-PROMPT-318: warns on long markdown without blocking", () => {
    const changed = decisions.map((d) => d.sectionKey === "role" || d.sectionKey === "audience" || d.sectionKey === "context" || d.sectionKey === "examples" ? { ...d, state: "answered" as const, customText: "a".repeat(4000) } : d);
    expect(assembleDraft(analysis, changed, settings).warning).toBe(true);
  });
  it("NEXO-PROMPT-607: la instrucción de una sección contiene solo su respuesta", () => {
    const role = analysis.sections[0]!;
    const answered = { ...decisions[0]!, state: "answered" as const, selectedOptions: ["Editor"], customText: "Con humor" };
    const change = sectionChangeInstruction({ label: "Rol", section: role, decision: answered });
    expect(change).toContain("solo lo relativo a «Rol»");
    expect(change).toContain("- Editor\n- Con humor");
    expect(change).toContain("editado a mano");
    expect(change).not.toMatch(/extensión|Tres viñetas/);
    expect(sectionChangeInstruction({ label: "Rol", section: role, decision: decisions[0]! })).toMatch(/^Quita del prompt la sección «Rol»/);
  });
  it("NEXO-PROMPT-607: el límite de extensión solo va si cambió", () => {
    const format = { label: "Formato", section: analysis.sections[5]!, decision: { ...decisions[5]!, state: "confirmed" as const } };
    expect(sectionChangeInstruction({ ...format, settings: { maxWords: 200, excludeStructured: false } })).toContain("no debe superar las 200 palabras");
    expect(sectionChangeInstruction({ ...format, settings })).toContain("Quita cualquier límite");
  });
});
