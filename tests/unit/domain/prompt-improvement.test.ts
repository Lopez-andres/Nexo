import { describe, expect, it } from "vitest";
import { InvalidPromptImprovementError, isLiteralEvidence, parsePromptDiagnosis, parsePromptTechniques, parsePromptVariants, parseProviderJson } from "@/domain/prompt-improvement";

describe("contratos de mejora de prompts", () => {
  it("NEXO-PROMPT-501: requiere evidencia literal y no expone puntuaciones", () => {
    expect(() => parsePromptDiagnosis({ findings: [{ severity: "high", evidence: "no existe", issue: "x", suggestion: "y" }] }, "texto fuente"))
      .toThrow(InvalidPromptImprovementError);
    const result = parsePromptDiagnosis({ score: 9, findings: [] }, "texto fuente");
    expect(result).toEqual([]);
    expect(JSON.stringify(result)).not.toContain("9");
  });

  it("NEXO-PROMPT-501: descarta solo los hallazgos inválidos y conserva los válidos", () => {
    const source = "Actúa como docente.\nExplica claves primarias.";
    const findings = parsePromptDiagnosis({ findings: [
      { severity: "high", evidence: "Actúa como docente…", issue: "Rol vago", suggestion: "Precisa el nivel." },
      { severity: "medium", evidence: "inventado por el modelo", issue: "x", suggestion: "y" },
      { severity: "critical", evidence: "Explica", issue: "x", suggestion: "y" },
      { severity: "low", evidence: "  Explica   claves\nprimarias ", issue: "Sin ejemplo", suggestion: "Añade uno." },
    ] }, source);
    expect(findings.map((f) => f.severity)).toEqual(["high", "low"]);
  });

  it("NEXO-PROMPT-501: acepta evidencia entre comillas y con espacios distintos", () => {
    expect(isLiteralEvidence("«claves   primarias»", "Explica claves primarias.")).toBe(true);
    expect(isLiteralEvidence("...", "Explica claves primarias.")).toBe(false);
    expect(isLiteralEvidence("claves foráneas", "Explica claves primarias.")).toBe(false);
  });

  it("NEXO-PROMPT-509: interpreta JSON envuelto en un bloque de código y rechaza texto libre", () => {
    expect(parseProviderJson('```json\n{"findings":[]}\n```')).toEqual({ findings: [] });
    expect(parseProviderJson('```\n{"a":1}```')).toEqual({ a: 1 });
    expect(parseProviderJson('{"a":1}')).toEqual({ a: 1 });
    expect(() => parseProviderJson("Aquí tienes el JSON: {}")).toThrow(InvalidPromptImprovementError);
  });

  it("NEXO-PROMPT-502: no acepta más de cuatro técnicas", () => {
    const techniques = Array.from({ length: 5 }, (_, i) => ({ id: String(i), name: "Nombre", purpose: "Propósito", instruction: "Instrucción" }));
    expect(() => parsePromptTechniques({ techniques })).toThrow(InvalidPromptImprovementError);
  });

  it("NEXO-PROMPT-504: exige entre dos y cinco variantes", () => {
    const one = { variants: [{ id: "a", approach: "Directa", content: "Prompt" }] };
    expect(() => parsePromptVariants(one)).toThrow(InvalidPromptImprovementError);
  });
});
