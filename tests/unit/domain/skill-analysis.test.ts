import { describe, expect, it } from "vitest";

import { readProviderJson, unwrapCodeFence } from "@/domain/provider-json";
import { SKILL_SECTION_KEYS } from "@/domain/skill";
import { InvalidSkillResultError, parseDescriptionVariants, parseSkillAnalysis, readSkillJson } from "@/domain/skill-analysis";

interface SectionPayload { key: string; status: string; text: string | null; question: string | null }

function analysisPayload(overrides: Record<string, unknown> = {}) {
  return {
    sections: SKILL_SECTION_KEYS.map((key): SectionPayload => ({ key, status: "missing", text: null, question: `¿Qué hay de ${key}?` })),
    suggestedName: "revisar-contratos",
    suggestedDescription: "Revisa contratos. Úsala al recibir uno.",
    ...overrides,
  };
}

function reasonOf(action: () => unknown): string | undefined {
  try { action(); }
  catch (error) { return error instanceof InvalidSkillResultError ? error.reason : "otro"; }
  return undefined;
}

describe("JSON del proveedor", () => {
  it("acepta JSON puro o en un bloque ```json y rechaza lo demás", () => {
    expect(readProviderJson('{"a":1}')).toEqual({ a: 1 });
    expect(readProviderJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(readProviderJson('```\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(unwrapCodeFence('```python\nx\n```')).toBe('```python\nx\n```');
    expect(unwrapCodeFence("```")).toBe("```");
    expect(readProviderJson("{roto")).toBeUndefined();
    expect(reasonOf(() => readSkillJson("no es json"))).toBe("invalid_json");
  });
});

describe("análisis de la idea (NEXO-SKILL-001, NEXO-SKILL-002)", () => {
  it("devuelve las seis secciones en el orden del contrato con estado, texto y pregunta", () => {
    const payload = analysisPayload();
    payload.sections[2] = { key: "instructions", status: "provided", text: "  Lee el contrato.  ", question: null };
    payload.sections[0] = { key: "purpose", status: "inferred", text: "Detectar riesgos.", question: "¿Es correcto?" };
    const analysis = parseSkillAnalysis({ ...payload, sections: [...payload.sections].reverse() });
    expect(Object.keys(analysis.sections)).toEqual([...SKILL_SECTION_KEYS]);
    expect(analysis.sections.instructions).toEqual({ status: "provided", text: "Lee el contrato.", question: null });
    expect(analysis.sections.purpose).toEqual({ status: "inferred", text: "Detectar riesgos.", question: "¿Es correcto?" });
    expect(analysis.sections.examples).toEqual({ status: "missing", text: null, question: "¿Qué hay de examples?" });
    expect(analysis.suggestedName).toBe("revisar-contratos");
  });

  it("no presenta como encontrado algo sin texto ni descarta un texto con estado incoherente", () => {
    const payload = analysisPayload();
    payload.sections[0] = { key: "purpose", status: "provided", text: "   ", question: null };
    payload.sections[1] = { key: "activation", status: "missing", text: "Cuando llegue un contrato.", question: null };
    payload.sections[3] = { key: "outputFormat", status: "desconocido", text: null, question: null };
    const analysis = parseSkillAnalysis(payload);
    expect(analysis.sections.purpose.status).toBe("missing");
    expect(analysis.sections.activation).toEqual({ status: "inferred", text: "Cuando llegue un contrato.", question: null });
    expect(analysis.sections.outputFormat.status).toBe("missing");
  });

  it("descarta sugerencias de nombre o descripción que no cumplen el estándar sin anular el análisis", () => {
    const analysis = parseSkillAnalysis(analysisPayload({ suggestedName: "Revisar Contratos", suggestedDescription: "x".repeat(1025) }));
    expect(analysis.suggestedName).toBeNull();
    expect(analysis.suggestedDescription).toBeNull();
    expect(parseSkillAnalysis(analysisPayload({ suggestedName: null, suggestedDescription: 3 })).suggestedName).toBeNull();
  });

  it("conserva un texto de sección largo para que el usuario lo recorte", () => {
    const payload = analysisPayload();
    payload.sections[4] = { key: "examples", status: "inferred", text: "x".repeat(5000), question: null };
    expect(parseSkillAnalysis(payload).sections.examples.text).toHaveLength(5000);
  });

  it.each([
    ["no es un objeto", [], "analysis_shape"],
    ["sin secciones", { sections: "x" }, "analysis_shape"],
    ["clave desconocida", analysisPayload({ sections: [{ key: "otra", status: "missing" }] }), "analysis_section_key"],
    ["sección repetida", analysisPayload({ sections: [{ key: "purpose" }, { key: "purpose" }] }), "analysis_section_duplicate"],
    ["faltan secciones", analysisPayload({ sections: [{ key: "purpose", status: "missing" }] }), "analysis_section_count"],
  ])("rechaza el análisis si %s", (_case, payload, reason) => {
    expect(reasonOf(() => parseSkillAnalysis(payload))).toBe(reason);
  });
});

describe("descripciones alternativas (NEXO-SKILL-007)", () => {
  it("quita vacías, repetidas y demasiado largas, y devuelve como máximo las pedidas", () => {
    const variants = parseDescriptionVariants({ descriptions: [" Una ", "Una", "", "x".repeat(1025), 4, "Dos", "Tres", "Cuatro"] }, 2);
    expect(variants).toEqual(["Una", "Dos"]);
  });

  it("rechaza respuestas sin descripciones utilizables", () => {
    expect(reasonOf(() => parseDescriptionVariants({ descriptions: ["", "  "] }, 3))).toBe("variants_empty");
    expect(reasonOf(() => parseDescriptionVariants({ variants: [] }, 3))).toBe("variants_shape");
    expect(reasonOf(() => parseDescriptionVariants(null, 3))).toBe("variants_shape");
  });
});
