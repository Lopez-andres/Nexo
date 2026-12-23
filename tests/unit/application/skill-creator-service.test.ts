import { describe, expect, it, vi } from "vitest";

import { SKILL_ANALYSIS_SCHEMA, SKILL_OUTPUT_TOKENS, SKILL_SHAPE_SCHEMA, SKILL_VARIANTS_SCHEMA, SkillCreatorService } from "@/application/skill-creator-service";
import { ValidationError } from "@/domain/errors";
import type { AiProvider, AiTextRequest } from "@/domain/ports/ai-provider";
import { SKILL_SECTION_KEYS } from "@/domain/skill";
import { InvalidSkillResultError } from "@/domain/skill-analysis";
import { COMMON_SKILL_PRACTICES, SKILL_TARGETS, skillTool } from "@/domain/skill-practices";

function fakeProvider(text: string) {
  const generateText = vi.fn((_request: AiTextRequest) => Promise.resolve({ text, providerType: "anthropic" as const }));
  const provider: AiProvider = { type: "anthropic", generateText };
  return { generateText, service: new SkillCreatorService(() => provider) };
}

const ANALYSIS = JSON.stringify({
  sections: SKILL_SECTION_KEYS.map((key) => ({ key, status: key === "purpose" ? "provided" : "missing", text: key === "purpose" ? "Detectar riesgos." : null, question: null })),
  suggestedName: "revisar-contratos",
  suggestedDescription: "Revisa contratos.",
});

const variantsInput = { idea: "Revisar contratos", target: "codex" as const, toolName: "", name: "revisar-contratos", description: "Actual", sections: { purpose: "Detectar riesgos.", examples: "  " } };

describe("SkillCreatorService.analyze (NEXO-SKILL-001)", () => {
  it("envía la idea con el esquema, el tope de salida y la etiqueta del destino", async () => {
    const { service, generateText } = fakeProvider(ANALYSIS);
    const analysis = await service.analyze("  Revisar contratos  ", "claude-code");
    expect(analysis.sections.purpose.status).toBe("provided");
    const request = generateText.mock.calls[0]![0];
    expect(request.responseSchema).toBe(SKILL_ANALYSIS_SCHEMA);
    expect(request.maxOutputTokens).toBe(SKILL_OUTPUT_TOKENS);
    expect(JSON.parse(request.input)).toEqual({ idea: "Revisar contratos", target: "Claude Code", output: "analysis" });
  });

  it.each([
    ["idea vacía", "   ", "claude-code"],
    ["idea demasiado larga", "x".repeat(12_001), "claude-code"],
    ["destino desconocido", "Una idea", "cursor"],
  ])("no llama al proveedor con %s", async (_case, idea, target) => {
    const { service, generateText } = fakeProvider(ANALYSIS);
    await expect(service.analyze(idea, target as "codex")).rejects.toBeInstanceOf(ValidationError);
    expect(generateText).not.toHaveBeenCalled();
  });

  it("rechaza una respuesta que no cumple el contrato", async () => {
    await expect(fakeProvider("{}").service.analyze("Una idea", "codex")).rejects.toBeInstanceOf(InvalidSkillResultError);
  });
});

describe("SkillCreatorService.shape (NEXO-SKILL-015 y 018)", () => {
  const SHAPED = JSON.stringify({
    name: "revisar-contratos", description: "Revisa contratos. Úsala al recibir uno.",
    sections: [{ key: "purpose", text: "Detecta riesgos." }], changes: [{ kind: "clarified", text: "Precisé el propósito." }],
  });

  it("envía solo las respuestas con contenido y devuelve la skill con sus cambios", async () => {
    const { service, generateText } = fakeProvider(SHAPED);
    const { draft, changes } = await service.shape(variantsInput);
    expect(draft.sections.purpose.text).toBe("Detecta riesgos.");
    expect(changes).toHaveLength(1);
    const request = generateText.mock.calls[0]![0];
    expect(request.responseSchema).toBe(SKILL_SHAPE_SCHEMA);
    expect(JSON.parse(request.input)).toEqual({
      idea: "Revisar contratos", target: "Codex", name: "revisar-contratos", description: "Actual", answers: { purpose: "Detectar riesgos." }, output: "skill",
    });
  });

  it("cada herramienta recibe las prácticas comunes y solo sus reglas propias", async () => {
    for (const target of SKILL_TARGETS) {
      const { service, generateText } = fakeProvider(SHAPED);
      await service.shape({ ...variantsInput, target });
      const instructions = generateText.mock.calls[0]![0].instructions ?? "";
      for (const practice of COMMON_SKILL_PRACTICES) expect(instructions).toContain(practice);
      for (const other of SKILL_TARGETS) {
        for (const practice of skillTool(other).practices) expect(instructions.includes(practice), `${target}: ${practice}`).toBe(other === target);
      }
    }
  });

  it("con «Otra» dice el nombre que escribió la persona o el estándar abierto", async () => {
    const { service, generateText } = fakeProvider(SHAPED);
    await service.shape({ ...variantsInput, target: "other", toolName: " Mi agente " });
    await service.shape({ ...variantsInput, target: "other" });
    expect(generateText.mock.calls.map(([request]) => (JSON.parse(request.input) as { target: string }).target)).toEqual(["Mi agente", "Cualquiera que lea el estándar Agent Skills"]);
  });

  it("funciona sin idea si hay respuestas, y rechaza un resultado inválido", async () => {
    await expect(fakeProvider(SHAPED).service.shape({ ...variantsInput, idea: "" })).resolves.toBeDefined();
    await expect(fakeProvider("{}").service.shape(variantsInput)).rejects.toBeInstanceOf(InvalidSkillResultError);
  });
});

describe("SkillCreatorService.generateDescriptionVariants (NEXO-SKILL-007)", () => {
  it("pide exactamente las descripciones solicitadas con el borrador incluido", async () => {
    const { service, generateText } = fakeProvider('{"descriptions":["Una","Dos","Tres"]}');
    expect(await service.generateDescriptionVariants(variantsInput, 3)).toEqual(["Una", "Dos", "Tres"]);
    const request = generateText.mock.calls[0]![0];
    expect(request.responseSchema).toBe(SKILL_VARIANTS_SCHEMA);
    expect(request.maxOutputTokens).toBe(SKILL_OUTPUT_TOKENS);
    expect(request.instructions).toContain("exactamente 3 descripciones");
    expect(JSON.parse(request.input)).toEqual({
      idea: "Revisar contratos", target: "Codex", name: "revisar-contratos", currentDescription: "Actual",
      sections: { purpose: "Detectar riesgos." }, output: "descriptions",
    });
  });

  it.each([0, 6, 2.5, Number.NaN])("rechaza pedir %s descripciones sin llamar al proveedor", async (count) => {
    const { service, generateText } = fakeProvider('{"descriptions":["Una"]}');
    await expect(service.generateDescriptionVariants(variantsInput, count)).rejects.toBeInstanceOf(ValidationError);
    expect(generateText).not.toHaveBeenCalled();
  });

  it.each([
    ["nombre demasiado largo", { name: "a".repeat(65) }],
    ["descripción demasiado larga", { description: "x".repeat(1025) }],
    ["sección demasiado larga", { sections: { purpose: "x".repeat(4001) } }],
    ["sección que no es texto", { sections: { purpose: 3 as unknown as string } }],
    ["destino desconocido", { target: "cursor" as "codex" }],
    ["herramienta demasiado larga", { toolName: "x".repeat(61) }],
    ["ni idea ni secciones", { idea: "", sections: {} }],
  ])("rechaza un borrador con %s", async (_case, overrides) => {
    const { service, generateText } = fakeProvider('{"descriptions":["Una"]}');
    await expect(service.generateDescriptionVariants({ ...variantsInput, ...overrides }, 2)).rejects.toBeInstanceOf(ValidationError);
    expect(generateText).not.toHaveBeenCalled();
  });
});
