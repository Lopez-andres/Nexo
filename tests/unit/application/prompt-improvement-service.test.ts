import { describe, expect, it } from "vitest";
import { AiOutputLimitError, type AiProvider, type AiTextRequest, type AiTextResult } from "@/domain/ports/ai-provider";
import { estimateOutputTokens, IMPROVEMENT_SCHEMAS, MAX_IMPROVEMENT_OUTPUT_TOKENS, PromptImprovementService } from "@/application/prompt-improvement-service";
import { MAX_ADJUSTMENT_LENGTH } from "@/domain/prompt-improvement";
import { TASK_TECHNIQUES } from "@/domain/prompt-techniques";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

function fakeProvider(payload: unknown) {
  const requests: AiTextRequest[] = [];
  const provider: AiProvider = {
    type: "anthropic",
    async generateText(request): Promise<AiTextResult> {
      requests.push(request);
      return { text: JSON.stringify(payload), providerType: "anthropic", model: "fixture" };
    },
  };
  return { provider, requests };
}

describe("PromptImprovementService", () => {
  it("NEXO-PROMPT-501: exige evidencia literal y no cambia el texto con un diagnóstico", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, text } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "Escribe un resumen breve." });
    const fake = fakeProvider({ findings: [{ severity: "high", evidence: "resumen breve", issue: "No define audiencia", suggestion: "Indica a quién va dirigido." }] });
    const service = new PromptImprovementService(projects, () => fake.provider);

    const result = await service.diagnose(project.id);

    expect(result).toMatchObject({ sourceRevision: 1, data: [{ severity: "high", evidence: "resumen breve" }] });
    expect(await projects.findCurrentText(project.id)).toEqual(text);
    expect(fake.requests[0]?.instructions).toContain("no incluyas puntaje");
  });

  it("NEXO-PROMPT-502/503: aplica varias técnicas en una sola solicitud y entrega una propuesta", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, text } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const fake = fakeProvider({ content: "Escribe un resumen estructurado.", changeSummary: "Aclara estructura y audiencia." });
    const service = new PromptImprovementService(projects, () => fake.provider);

    const result = await service.applyTechniques(project.id, [
      { id: "audiencia", name: "Audiencia", purpose: "Aclararla", instruction: "Indica la audiencia." },
      { id: "estructura", name: "Estructura", purpose: "Ordenarla", instruction: "Define secciones." },
    ]);

    expect(result.data).toMatchObject({ content: "Escribe un resumen estructurado." });
    expect(fake.requests).toHaveLength(1);
    expect(JSON.parse(fake.requests[0]!.input).parameters.techniques).toHaveLength(2);
    expect(await projects.findCurrentText(project.id)).toEqual(text);
  });

  it("NEXO-PROMPT-504/505: limita variantes y no las guarda", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, text } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const payload = { variants: [
      { id: "a", approach: "Directo", content: "Prompt A" },
      { id: "b", approach: "Detallado", content: "Prompt B" },
    ] };
    const service = new PromptImprovementService(projects, () => fakeProvider(payload).provider);
    expect((await service.generateVariants(project.id, 2)).data).toHaveLength(2);
    expect(() => service.generateVariants(project.id, 1)).toThrow("invalid_variant_count");
    expect(await projects.findCurrentText(project.id)).toEqual(text);
  });

  it("NEXO-PROMPT-506: envía la instrucción de ajuste libre y no cambia el texto", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, text } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const fake = fakeProvider({ content: "Escribe con un ejemplo.", changeSummary: "Añade un ejemplo." });
    const service = new PromptImprovementService(projects, () => fake.provider);

    expect((await service.adjust(project.id, "Añade un ejemplo breve.")).data.content).toContain("ejemplo");
    expect(JSON.parse(fake.requests[0]!.input).parameters.adjustment).toBe("Añade un ejemplo breve.");
    expect(await projects.findCurrentText(project.id)).toEqual(text);
  });

  it("NEXO-PROMPT-607: la respuesta completa de una sección cabe en un ajuste", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const fake = fakeProvider({ content: "Nuevo", changeSummary: "s" });
    const service = new PromptImprovementService(projects, () => fake.provider);
    await service.adjust(project.id, "x".repeat(MAX_ADJUSTMENT_LENGTH));
    expect(() => service.adjust(project.id, "x".repeat(MAX_ADJUSTMENT_LENGTH + 1))).toThrow("invalid_adjustment");
    expect(() => service.adjust(project.id, " ")).toThrow("invalid_adjustment");
    expect(fake.requests).toHaveLength(1);
    expect(fake.requests[0]!.instructions).toContain("también lo que la persona editó a mano");
  });

  it("NEXO-PROMPT-611 y 612: la reescritura y los ajustes llevan todas las técnicas y las reglas contra lo inventado", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const fake = fakeProvider({ content: "Nuevo", changeSummary: "s" });
    const service = new PromptImprovementService(projects, () => fake.provider);
    await service.rewriteDraft(project.id, "## Tarea\n\nEscribe.");
    await service.adjust(project.id, "Más corto");
    for (const { instructions } of fake.requests) {
      for (const { task, technique } of TASK_TECHNIQUES) expect(instructions).toContain(`${task}: ${technique}`);
      expect(instructions).toContain("No le inventes credenciales");
      expect(instructions).toContain("[DATO: qué falta]");
      expect(instructions).toContain("{variable}");
      expect(instructions).toMatch(/changeSummary.*técnica/);
      expect(instructions).toContain("No pidas que el asistente muestre su razonamiento privado");
    }
    expect(fake.requests[0]!.instructions).toContain("## Criterios de calidad");
  });

  describe("salida estructurada y tope de tokens (revisión de NEXT-002)", () => {
    it("envía el esquema JSON correspondiente a cada operación", async () => {
      const projects = new InMemoryPromptProjectRepository();
      const { project } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "Escribe un resumen." });
      const fake = fakeProvider({ findings: [] });
      await new PromptImprovementService(projects, () => fake.provider).diagnose(project.id);
      expect(fake.requests[0]?.responseSchema).toBe(IMPROVEMENT_SCHEMAS.findings);
      expect(fake.requests[0]?.maxOutputTokens).toBe(4000);
    });

    it("el tope estimado crece con la longitud del prompt y el número de variantes", () => {
      expect(estimateOutputTokens("variants", 9000, 5)).toBeGreaterThan(estimateOutputTokens("variants", 9000, 2));
      expect(estimateOutputTokens("proposal", 30_000)).toBeGreaterThan(estimateOutputTokens("proposal", 300));
      expect(estimateOutputTokens("findings", 50_000)).toBe(4000);
    });

    it("NEXO-PROMPT-504/509: no llama al proveedor si las variantes no caben", async () => {
      const projects = new InMemoryPromptProjectRepository();
      const { project, text } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "x".repeat(20_000) });
      const fake = fakeProvider({ variants: [] });
      const service = new PromptImprovementService(projects, () => fake.provider);
      expect(estimateOutputTokens("variants", 20_000, 5)).toBeGreaterThan(MAX_IMPROVEMENT_OUTPUT_TOKENS);
      await expect(service.generateVariants(project.id, 5)).rejects.toBeInstanceOf(AiOutputLimitError);
      expect(fake.requests).toHaveLength(0);
      expect(await projects.findCurrentText(project.id)).toEqual(text);
    });
  });

  it("NEXO-UI-001 (reescritura): reescribe el borrador con el prompt original como contexto y no guarda nada", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, text } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "Explica recursividad." });
    const fake = fakeProvider({ content: "## Rol\n\nEres profesor de programación...", changeSummary: "Desarrollé rol y tarea." });
    const service = new PromptImprovementService(projects, () => fake.provider);

    const result = await service.rewriteDraft(project.id, "## Rol\n\nProfesor.");

    expect(result).toMatchObject({ sourceRevision: 1, data: { changeSummary: "Desarrollé rol y tarea." } });
    const input = JSON.parse(fake.requests[0]!.input);
    expect(input).toEqual({ source: "## Rol\n\nProfesor.", parameters: { original: "Explica recursividad." }, output: "proposal" });
    await projects.saveCurrentText({ projectId: project.id, content: "Explica recursividad en Python.", source: "manual" }, 1);
    await service.rewriteDraft(project.id, "## Rol\n\nProfesor.");
    // Lo editado antes de terminar también llega a la IA.
    expect(JSON.parse(fake.requests[1]!.input).parameters).toEqual({ original: "Explica recursividad.", current: "Explica recursividad en Python." });
    expect(fake.requests[0]!.instructions).toContain("[DATO:");
    expect(fake.requests[0]!.maxOutputTokens).toBeGreaterThanOrEqual(8000);
    expect(await projects.findCurrentText(project.id)).toEqual({ ...text, revision: 2, content: "Explica recursividad en Python." });
  });

  it("NEXO-PROMPT-006/011: la reescritura no añade las secciones omitidas", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "x" });
    const fake = fakeProvider({ content: "## Rol\n\nA\n\n## Tono\n\nCercano\n\n## Criterios de calidad\n\n```\n## Tono\n```", changeSummary: "s" });
    const service = new PromptImprovementService(projects, () => fake.provider);

    const result = await service.rewriteDraft(project.id, "## Rol\n\nA\n");

    expect(result.data.content).toBe("## Rol\n\nA\n\n## Criterios de calidad\n\n```\n## Tono\n```\n");
  });

  it("rechaza un borrador vacío o demasiado largo sin llamar a la IA", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "x" });
    const fake = fakeProvider({});
    const service = new PromptImprovementService(projects, () => fake.provider);
    await expect(service.rewriteDraft(project.id, "  ")).rejects.toThrow();
    await expect(service.rewriteDraft(project.id, "x".repeat(60_001))).rejects.toThrow();
    expect(fake.requests).toHaveLength(0);
  });
});
