import { describe, expect, it } from "vitest";

import { readProviderJson, unwrapCodeFence } from "@/domain/provider-json";
import { SKILL_SECTION_KEYS } from "@/domain/skill";
import {
  InvalidSkillResultError, parseDescriptionVariants, parseShapedSkill, parseSkillAnalysis, readSkillJson, type SkillShapeSource,
} from "@/domain/skill-analysis";

interface SectionPayload { key: string; status: string; text: string | null; question: string | null; options?: unknown }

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
    expect(analysis.sections.instructions).toEqual({ status: "provided", text: "Lee el contrato.", question: null, options: [] });
    expect(analysis.sections.purpose).toEqual({ status: "inferred", text: "Detectar riesgos.", question: "¿Es correcto?", options: [] });
    expect(analysis.sections.examples).toEqual({ status: "missing", text: null, question: "¿Qué hay de examples?", options: [] });
    expect(analysis.suggestedName).toBe("revisar-contratos");
  });

  it("no presenta como encontrado algo sin texto ni descarta un texto con estado incoherente", () => {
    const payload = analysisPayload();
    payload.sections[0] = { key: "purpose", status: "provided", text: "   ", question: null };
    payload.sections[1] = { key: "activation", status: "missing", text: "Cuando llegue un contrato.", question: null };
    payload.sections[3] = { key: "outputFormat", status: "desconocido", text: null, question: null };
    const analysis = parseSkillAnalysis(payload);
    expect(analysis.sections.purpose.status).toBe("missing");
    expect(analysis.sections.activation).toEqual({ status: "inferred", text: "Cuando llegue un contrato.", question: null, options: [] });
    expect(analysis.sections.outputFormat.status).toBe("missing");
  });

  it("descarta sugerencias de nombre o descripción que no cumplen el estándar sin anular el análisis", () => {
    const analysis = parseSkillAnalysis(analysisPayload({ suggestedName: "Revisar Contratos", suggestedDescription: "x".repeat(1025) }));
    expect(analysis.suggestedName).toBeNull();
    expect(analysis.suggestedDescription).toBeNull();
    expect(parseSkillAnalysis(analysisPayload({ suggestedName: null, suggestedDescription: 3 })).suggestedName).toBeNull();
  });

  it("NEXO-SKILL-012: limpia las opciones: sin vacías, repetidas ni de más", () => {
    const payload = analysisPayload();
    payload.sections[2] = { key: "instructions", status: "missing", text: null, question: "¿Pasos?", options: [" Leer ", "leer", "", 3, "x".repeat(301), "Marcar", "Resumir", "Citar", "Comprobar", "Sobra"] };
    payload.sections[3] = { key: "outputFormat", status: "missing", text: null, question: "¿Forma?", options: "tabla" };
    const { sections } = parseSkillAnalysis(payload);
    expect(sections.instructions.options).toEqual(["Leer", "Marcar", "Resumir", "Citar", "Comprobar"]);
    expect(sections.outputFormat.options).toEqual([]);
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

describe("skill moldeada (NEXO-SKILL-015 a 019)", () => {
  const source: SkillShapeSource = {
    name: "revisar-contratos", description: "Revisa contratos.",
    sections: { purpose: "Detectar riesgos.", activation: "Al recibir un contrato.", instructions: "- Leer\n- Marcar" },
  };
  const shaped = (overrides: Record<string, unknown> = {}) => ({
    name: "revisar-contratos", description: "Revisa contratos y marca riesgos. Úsala al recibir uno.",
    sections: [{ key: "purpose", text: "Detecta cláusulas de riesgo." }, { key: "instructions", text: "1. Lee.\n2. Marca." }],
    changes: [{ kind: "clarified", text: "Convertí las opciones en pasos." }],
    ...overrides,
  });
  const parse = (value: unknown, target: "codex" | "claude-code" = "codex") => parseShapedSkill(value, source, target);

  it("devuelve el borrador y los cambios; los activadores pueden irse a la descripción", () => {
    const { draft, changes } = parse(shaped());
    expect(draft.description).toBe("Revisa contratos y marca riesgos. Úsala al recibir uno.");
    expect(draft.sections.instructions).toEqual({ text: "1. Lee.\n2. Marca.", status: "answered" });
    expect(draft.sections.activation.status).toBe("omitted");
    expect(changes).toEqual([{ kind: "clarified", text: "Convertí las opciones en pasos." }]);
  });

  it("NEXO-SKILL-016: descarta una sección que la persona no incluyó", () => {
    const { draft } = parse(shaped({ sections: [...shaped().sections, { key: "constraints", text: "Inventada" }, { key: "otra", text: "x" }] }));
    expect(draft.sections.constraints).toEqual({ text: "", status: "omitted" });
  });

  it("si la IA olvida una sección elegida, conserva lo que escribió la persona", () => {
    expect(parse(shaped({ sections: [{ key: "purpose", text: "Detecta." }] })).draft.sections.instructions.text).toBe("- Leer\n- Marcar");
  });

  it("un nombre o una descripción inválidos dejan lo que había, con los activadores en su sección", () => {
    const { draft } = parse(shaped({ name: "Mal Nombre", description: "x".repeat(1025) }));
    expect(draft).toMatchObject({ name: "revisar-contratos", description: "Revisa contratos." });
    expect(draft.sections.activation).toEqual({ text: "Al recibir un contrato.", status: "answered" });
    expect(parse(shaped({ name: "revisar-con-claude" }), "claude-code").draft.name).toBe("revisar-contratos");
  });

  it("un título de primer nivel dentro de una sección no se confunde con el contrato, salvo en código", () => {
    const text = "# Constraints\n\nTexto\n\n```bash\n# comentario\n```\n\n# Otro";
    expect(parse(shaped({ sections: [{ key: "purpose", text }] })).draft.sections.purpose.text).toBe("## Constraints\n\nTexto\n\n```bash\n# comentario\n```\n\n## Otro");
  });

  it("ignora cambios mal formados", () => {
    expect(parse(shaped({ changes: [{ kind: "otro", text: "x" }, { kind: "added", text: "  " }, null, { kind: "added", text: "Límite." }] })).changes).toEqual([{ kind: "added", text: "Límite." }]);
    expect(parse(shaped({ changes: "x" })).changes).toEqual([]);
  });

  it.each([
    ["no es un objeto", null, "shape_structure"],
    ["sin secciones", shaped({ sections: undefined }), "shape_structure"],
    ["secciones vacías", shaped({ sections: [] }), "shape_empty"],
    ["una sección demasiado larga", shaped({ sections: [{ key: "purpose", text: "x".repeat(4001) }] }), "shape_purpose"],
  ])("rechaza el resultado si %s", (_case, value, reason) => {
    expect(reasonOf(() => parse(value))).toBe(reason);
  });

  it("rechaza el resultado si no queda ningún nombre válido", () => {
    expect(reasonOf(() => parseShapedSkill(shaped({ name: "Mal Nombre" }), { ...source, name: "" }, "codex"))).toBe("shape_name");
  });
});
