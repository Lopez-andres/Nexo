import { afterEach, describe, expect, it, vi } from "vitest";

import type { SkillCreatorService } from "@/application/skill-creator-service";
import { ValidationError } from "@/domain/errors";
import { AiOutputLimitError, AiProviderError } from "@/domain/ports/ai-provider";
import { InvalidSkillResultError } from "@/domain/skill-analysis";
import { SKILL_MESSAGES, handleSkillAction } from "@/app/skills/handlers";

const IDEA = "Idea ficticia con un dato que no debe registrarse: contrato-secreto-42";

function serviceWith(overrides: Partial<Record<"analyze" | "shape" | "generateDescriptionVariants", (...args: unknown[]) => Promise<unknown>>>) {
  const analyze = vi.fn(overrides.analyze ?? (() => Promise.resolve({ ok: "analysis" })));
  const shape = vi.fn(overrides.shape ?? (() => Promise.resolve({ ok: "skill" })));
  const generateDescriptionVariants = vi.fn(overrides.generateDescriptionVariants ?? (() => Promise.resolve(["Una"])));
  const service = { analyze, shape, generateDescriptionVariants } as unknown as SkillCreatorService;
  return { analyze, shape, generateDescriptionVariants, factory: () => service };
}

afterEach(() => vi.restoreAllMocks());

describe("acciones del creador de skills", () => {
  it("analiza solo con una acción explícita y entradas válidas", async () => {
    const { analyze, factory } = serviceWith({});
    expect(await handleSkillAction(factory, { action: "analyze", idea: IDEA, target: "gemini" })).toEqual({ ok: true, data: { ok: "analysis" } });
    expect(analyze).toHaveBeenCalledWith(IDEA, "gemini", "");
  });

  it("moldea con el borrador validado, también sin idea", async () => {
    const { shape, factory } = serviceWith({});
    const input = { action: "shape", idea: "", target: "other", toolName: "Mi agente", name: "n", description: "d", sections: { purpose: "p" } };
    expect(await handleSkillAction(factory, input)).toEqual({ ok: true, data: { ok: "skill" } });
    expect(shape).toHaveBeenCalledWith({ idea: "", target: "other", toolName: "Mi agente", name: "n", description: "d", sections: { purpose: "p" } });
  });

  it("genera descripciones con el borrador validado", async () => {
    const { generateDescriptionVariants, factory } = serviceWith({});
    const input = { action: "variants", idea: IDEA, target: "codex", name: "n", description: "d", sections: { purpose: "p" }, count: 2 };
    expect(await handleSkillAction(factory, input)).toEqual({ ok: true, data: ["Una"] });
    expect(generateDescriptionVariants).toHaveBeenCalledWith({ idea: IDEA, target: "codex", toolName: "", name: "n", description: "d", sections: { purpose: "p" } }, 2);
    await handleSkillAction(factory, { ...input, sections: undefined });
    expect(generateDescriptionVariants).toHaveBeenLastCalledWith(expect.objectContaining({ sections: {} }), 2);
  });

  it.each([
    ["acción desconocida", { action: "export", idea: IDEA, target: "codex" }],
    ["idea que no es texto", { action: "analyze", idea: 1, target: "codex" }],
    ["destino desconocido", { action: "analyze", idea: IDEA, target: "cursor" }],
    ["herramienta que no es texto", { action: "shape", idea: IDEA, target: "other", toolName: 3, name: "n", description: "d" }],
    ["moldear sin nombre", { action: "shape", idea: IDEA, target: "codex", description: "d" }],
    ["secciones con clave desconocida", { action: "variants", idea: IDEA, target: "codex", name: "n", description: "d", sections: { otra: "x" }, count: 1 }],
    ["secciones que no son objeto", { action: "variants", idea: IDEA, target: "codex", name: "n", description: "d", sections: ["x"], count: 1 }],
    ["sección que no es texto", { action: "variants", idea: IDEA, target: "codex", name: "n", description: "d", sections: { purpose: 1 }, count: 1 }],
    ["número de variantes que no es número", { action: "variants", idea: IDEA, target: "codex", name: "n", description: "d", count: "3" }],
    ["nombre que no es texto", { action: "variants", idea: IDEA, target: "codex", name: null, description: "d", count: 1 }],
  ])("rechaza %s sin llamar al servicio", async (_case, input) => {
    const { analyze, shape, generateDescriptionVariants, factory } = serviceWith({});
    expect(await handleSkillAction(factory, input)).toEqual({ ok: false, message: SKILL_MESSAGES.failure });
    expect(analyze).not.toHaveBeenCalled();
    expect(shape).not.toHaveBeenCalled();
    expect(generateDescriptionVariants).not.toHaveBeenCalled();
  });

  it.each([
    ["validación", new ValidationError("idea", "Describe la idea de la skill."), "Describe la idea de la skill."],
    ["salida demasiado larga", new AiOutputLimitError("anthropic"), SKILL_MESSAGES.tooLong],
    ["proveedor caído", new AiProviderError("anthropic", true, "x"), SKILL_MESSAGES.unavailable],
    ["falta de configuración", new AiProviderError("anthropic", false, "Falta la variable ANTHROPIC_API_KEY."), SKILL_MESSAGES.configuration],
    ["configuración rechazada", new AiProviderError("anthropic", false, "El proveedor de IA rechazó la configuración (API key o modelo)."), SKILL_MESSAGES.configuration],
    ["respuesta ilegible", new AiProviderError("anthropic", false, "El proveedor devolvió una respuesta que no se puede interpretar."), SKILL_MESSAGES.invalid],
    ["resultado fuera de contrato", new InvalidSkillResultError("analysis_shape"), SKILL_MESSAGES.invalid],
    ["error inesperado", new TypeError(IDEA), SKILL_MESSAGES.failure],
  ])("traduce un error de %s a un mensaje recuperable (NEXO-SKILL-010)", async (_case, error, message) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { factory } = serviceWith({ analyze: () => Promise.reject(error) });
    expect(await handleSkillAction(factory, { action: "analyze", idea: IDEA, target: "codex" })).toEqual({ ok: false, message });
    for (const call of log.mock.calls) expect(call.join(" ")).not.toContain("contrato-secreto-42");
  });

  it("registra solo el tipo de error, nunca la idea (NEXO-SKILL-011)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { factory } = serviceWith({ analyze: () => Promise.reject(new TypeError(IDEA)) });
    await handleSkillAction(factory, { action: "analyze", idea: IDEA, target: "codex" });
    expect(log).toHaveBeenCalledWith("[skills] acción falló (TypeError).");
  });
});
