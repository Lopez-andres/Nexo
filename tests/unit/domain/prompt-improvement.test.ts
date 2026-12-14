import { describe, expect, it } from "vitest";
import { InvalidPromptImprovementError, parsePromptDiagnosis, parsePromptTechniques, parsePromptVariants } from "@/domain/prompt-improvement";

describe("contratos de mejora de prompts", () => {
  it("NEXO-PROMPT-501: requiere evidencia literal y rechaza puntuaciones", () => {
    expect(() => parsePromptDiagnosis({ findings: [{ severity: "high", evidence: "no existe", issue: "x", suggestion: "y" }] }, "texto fuente"))
      .toThrow(InvalidPromptImprovementError);
    expect(() => parsePromptDiagnosis({ score: 9, findings: [] }, "texto fuente"))
      .toThrow(InvalidPromptImprovementError);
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
