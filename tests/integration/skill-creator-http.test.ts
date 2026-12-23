import Anthropic from "@anthropic-ai/sdk";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { SKILL_OUTPUT_TOKENS, SkillCreatorService } from "@/application/skill-creator-service";
import { AiOutputLimitError, AiProviderError } from "@/domain/ports/ai-provider";
import { SKILL_SECTION_KEYS } from "@/domain/skill";
import { AnthropicAiProvider } from "@/infrastructure/ai/anthropic-ai-provider";
import { handleSkillAction, SKILL_MESSAGES } from "@/app/skills/handlers";

import { startFakeAnthropicServer } from "../support/fake-anthropic-server";
import { validShapedSkillPayload } from "../support/ai-payloads";

/** SPEC-SKILL-001 contra el endpoint de Messages simulado; nunca Anthropic real. */
describe("creador de skills con Messages HTTP simulado", () => {
  let server: Awaited<ReturnType<typeof startFakeAnthropicServer>>;
  beforeAll(async () => { server = await startFakeAnthropicServer(); });
  afterAll(async () => server.close());
  afterEach(() => { server.setScenario("valid"); server.setResponsePayload(null); server.setRawText(null); server.setStopReason("end_turn"); vi.restoreAllMocks(); });

  const service = () => new SkillCreatorService(() => new AnthropicAiProvider(
    new Anthropic({ apiKey: "test-only-fake-key", baseURL: server.baseURL, timeout: 500, maxRetries: 0, logLevel: "off" }),
    "test-model",
  ));

  it("NEXO-SKILL-001: analiza con salida estructurada y tope de 16000 tokens", async () => {
    server.setRawText("```json\n" + JSON.stringify({
      sections: SKILL_SECTION_KEYS.map((key) => ({ key, status: key === "purpose" ? "provided" : "missing", text: key === "purpose" ? "Detectar riesgos." : null, question: key === "purpose" ? null : "¿Cuál?" })),
      suggestedName: "revisar-contratos",
      suggestedDescription: "Revisa contratos.",
    }) + "\n```");
    const analysis = await service().analyze("Revisar contratos ficticios", "codex");
    expect(analysis.sections.purpose).toEqual({ status: "provided", text: "Detectar riesgos.", question: null, options: [] });
    expect(analysis.sections.examples.question).toBe("¿Cuál?");
    expect(server.getMetadata().lastRequest).toMatchObject({ hasOutputSchema: true, maxTokens: SKILL_OUTPUT_TOKENS });
  });

  it("NEXO-SKILL-007: devuelve como máximo las descripciones pedidas", async () => {
    server.setResponsePayload({ descriptions: ["Una", "Dos", "Tres"] });
    const input = { idea: "Revisar contratos", target: "gemini" as const, toolName: "", name: "revisar", description: "", sections: {} };
    expect(await service().generateDescriptionVariants(input, 2)).toEqual(["Una", "Dos"]);
  });

  it("NEXO-SKILL-015: moldea las respuestas con el esquema pedido", async () => {
    server.setResponsePayload(validShapedSkillPayload());
    const input = { idea: "", target: "codex" as const, toolName: "", name: "revisar", description: "Revisa.", sections: { purpose: "Revisar PR", constraints: "No cambiar archivos" } };
    const { draft, changes } = await service().shape(input);
    expect(draft.name).toBe("revisar-pull-requests");
    // Solo quedan las secciones que la persona incluyó.
    expect(Object.entries(draft.sections).filter(([, section]) => section.text).map(([key]) => key)).toEqual(["purpose", "constraints"]);
    expect(changes).toHaveLength(3);
    expect(server.getMetadata().lastRequest).toMatchObject({ hasOutputSchema: true, maxTokens: SKILL_OUTPUT_TOKENS });
  });

  it("NEXO-SKILL-010: los fallos del proveedor llegan como mensajes recuperables", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const analyze = (target = "codex") => handleSkillAction(service, { action: "analyze", idea: "Idea ficticia", target });
    server.setScenario("500");
    expect(await analyze()).toEqual({ ok: false, message: SKILL_MESSAGES.unavailable });
    server.setScenario("401");
    expect(await analyze()).toEqual({ ok: false, message: SKILL_MESSAGES.configuration });
    server.setScenario("invalid-json");
    expect(await analyze()).toEqual({ ok: false, message: SKILL_MESSAGES.invalid });
    server.setScenario("valid");
    server.setStopReason("max_tokens");
    await expect(service().analyze("Idea ficticia", "codex")).rejects.toBeInstanceOf(AiOutputLimitError);
    expect(await analyze()).toEqual({ ok: false, message: SKILL_MESSAGES.tooLong });
  });

  it("NEXO-SKILL-011: un error del proveedor no expone la idea", async () => {
    server.setScenario("500");
    const error = await service().analyze("contrato-secreto-42", "codex").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AiProviderError);
    expect(String((error as Error).message)).not.toContain("contrato-secreto-42");
  });
});
