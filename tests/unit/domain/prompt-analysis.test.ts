import { describe, expect, it } from "vitest";

import {
  InvalidPromptAnalysisError,
  parseAnalyzerOutput,
  parsePromptAnalysisResult,
  PROMPT_SECTION_KEYS,
} from "@/domain/prompt-analysis";

import { validAnalysisPayload, validAnalyzerPayload, type AnalysisPayload } from "../../support/analysis-fixtures";

const mutate = (change: (payload: AnalysisPayload) => unknown) => {
  const payload = validAnalysisPayload();
  return change(payload) ?? payload;
};

describe("Contrato PromptAnalysis (SPEC-AI-001)", () => {
  it("acepta un resultado válido con las siete secciones en orden estable (NEXO-AI-003)", () => {
    const result = parsePromptAnalysisResult(validAnalysisPayload());
    expect(result.language).toBe("es");
    expect(result.sections.map((s) => s.key)).toEqual([
      "role", "task", "audience", "context", "tone", "format", "examples",
    ]);
    expect(PROMPT_SECTION_KEYS).toHaveLength(7);
  });

  it("normaliza a null los textos en blanco que no son obligatorios y recorta las opciones", () => {
    const result = parsePromptAnalysisResult(
      mutate((p) => {
        p.sections[0]!.text = "   " as never;
        p.sections[0]!.options = ["  Editor  ", "Analista"];
        p.sections[1]!.question = "" as never;
      }),
    );
    expect(result.sections[0]).toMatchObject({ text: null, options: ["Editor", "Analista"] });
    expect(result.sections[1]!.question).toBeNull();
  });

  const invalid: [string, unknown][] = [
    ["no es un objeto", "texto libre"],
    ["null", null],
    ["un array", []],
    ["falta language", mutate((p) => { delete (p as Partial<AnalysisPayload>).language; })],
    ["language vacío", mutate((p) => { p.language = "  "; })],
    ["clave arbitraria en la raíz", mutate((p) => ({ ...p, reasoning: "paso a paso..." }))],
    ["sections no es un array", mutate((p) => ({ ...p, sections: {} }))],
    ["seis secciones", mutate((p) => { p.sections.pop(); })],
    ["ocho secciones", mutate((p) => { p.sections.push({ ...p.sections[0]! }); })],
    ["orden alterado", mutate((p) => { p.sections.reverse(); })],
    ["clave de sección repetida", mutate((p) => { p.sections[1]!.key = "role"; })],
    ["clave de sección desconocida", mutate((p) => { p.sections[6]!.key = "constraints"; })],
    ["estado desconocido", mutate((p) => { p.sections[0]!.status = "present"; })],
    ["clave arbitraria en una sección", mutate((p) => { (p.sections[0] as Record<string, unknown>).confidence = 0.9; })],
    ["falta un campo de sección", mutate((p) => { delete (p.sections[0] as Record<string, unknown>).options; })],
    ["complete sin texto", mutate((p) => { p.sections[1]!.text = null as never; })],
    ["complete con texto en blanco", mutate((p) => { p.sections[1]!.text = "  "; })],
    ["missing sin pregunta (NEXO-AI-004)", mutate((p) => { p.sections[0]!.question = null as never; })],
    ["unclear con pregunta en blanco", mutate((p) => { p.sections[2]!.question = " "; })],
    ["text no es string ni null", mutate((p) => { p.sections[1]!.text = 42 as never; })],
    ["options no es un array", mutate((p) => { p.sections[0]!.options = "Editor" as never; })],
    ["más de cinco opciones", mutate((p) => { p.sections[0]!.options = ["a", "b", "c", "d", "e", "f"]; })],
    ["opciones duplicadas", mutate((p) => { p.sections[0]!.options = ["Editor", " Editor "]; })],
    ["opción vacía", mutate((p) => { p.sections[0]!.options = ["Editor", " "]; })],
    ["opción que no es texto", mutate((p) => { p.sections[0]!.options = ["Editor", 3 as never]; })],
  ];

  it.each(invalid)("rechaza un resultado inválido: %s (NEXO-AI-006)", (_label, payload) => {
    expect(() => parsePromptAnalysisResult(payload)).toThrow(InvalidPromptAnalysisError);
  });

  it("NEXO-PROMPT-609: separa el título y el análisis vale con cualquier título o sin él", () => {
    const result = parsePromptAnalysisResult(validAnalysisPayload());
    expect(parseAnalyzerOutput(validAnalyzerPayload("Resumen breve"))).toEqual({ title: "Resumen breve", result });
    expect(parseAnalyzerOutput(validAnalyzerPayload(7))).toEqual({ title: 7, result });
    expect(parseAnalyzerOutput(validAnalysisPayload())).toEqual({ title: undefined, result });
    expect(() => parseAnalyzerOutput("texto")).toThrow(InvalidPromptAnalysisError);
  });

  it("el motivo del rechazo describe la estructura y no repite el contenido recibido (NEXO-AI-010)", () => {
    const secret = "CONTENIDO-PRIVADO-DEL-PROMPT";
    try {
      parsePromptAnalysisResult(mutate((p) => { p.sections[0]!.status = secret; }));
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
      expect((error as InvalidPromptAnalysisError).reason).toContain("sections[0].status");
    }
  });
});
