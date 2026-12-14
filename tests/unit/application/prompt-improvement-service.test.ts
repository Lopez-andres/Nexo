import { describe, expect, it } from "vitest";
import type { AiProvider, AiTextRequest, AiTextResult } from "@/domain/ports/ai-provider";
import { PromptVersionConflictError } from "@/domain/errors";
import { PromptImprovementService } from "@/application/prompt-improvement-service";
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
  it("NEXO-PROMPT-501: exige evidencia literal y no crea versiones para diagnóstico", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "P", baseText: "Escribe un resumen breve." });
    const fake = fakeProvider({ findings: [{ severity: "high", evidence: "resumen breve", issue: "No define audiencia", suggestion: "Indica a quién va dirigido." }] });
    const service = new PromptImprovementService(projects, () => fake.provider);

    const result = await service.diagnose(project.id);

    expect(result).toMatchObject({ sourceVersionNumber: 1, data: [{ severity: "high", evidence: "resumen breve" }] });
    expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
    expect(fake.requests[0]?.instructions).toContain("no incluyas puntaje");
  });

  it("NEXO-PROMPT-502/503: aplica varias técnicas en una sola solicitud y entrega una propuesta", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const fake = fakeProvider({ content: "Escribe un resumen estructurado.", changeSummary: "Aclara estructura y audiencia." });
    const service = new PromptImprovementService(projects, () => fake.provider);

    const result = await service.applyTechniques(project.id, [
      { id: "audiencia", name: "Audiencia", purpose: "Aclararla", instruction: "Indica la audiencia." },
      { id: "estructura", name: "Estructura", purpose: "Ordenarla", instruction: "Define secciones." },
    ]);

    expect(result.data).toMatchObject({ content: "Escribe un resumen estructurado." });
    expect(fake.requests).toHaveLength(1);
    expect(JSON.parse(fake.requests[0]!.input).parameters.techniques).toHaveLength(2);
    expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
  });

  it("NEXO-PROMPT-504/505: limita variantes y no las guarda", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const payload = { variants: [
      { id: "a", approach: "Directo", content: "Prompt A" },
      { id: "b", approach: "Detallado", content: "Prompt B" },
    ] };
    const service = new PromptImprovementService(projects, () => fakeProvider(payload).provider);
    expect((await service.generateVariants(project.id, 2)).data).toHaveLength(2);
    expect(() => service.generateVariants(project.id, 1)).toThrow("invalid_variant_count");
    expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
  });

  it("NEXO-PROMPT-506: envía la instrucción de ajuste libre y mantiene el historial intacto", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const fake = fakeProvider({ content: "Escribe con un ejemplo.", changeSummary: "Añade un ejemplo." });
    const service = new PromptImprovementService(projects, () => fake.provider);

    expect((await service.adjust(project.id, "Añade un ejemplo breve.")).data.content).toContain("ejemplo");
    expect(JSON.parse(fake.requests[0]!.input).parameters.adjustment).toBe("Añade un ejemplo breve.");
    expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
  });

  it("NEXO-PROMPT-506/507/508: solo confirmar crea una versión guiada y conserva la anterior", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const service = new PromptImprovementService(projects, () => fakeProvider({}).provider);

    expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
    const number = await service.confirm(project.id, 1, "Prompt ajustado");
    const versions = await projects.listVersions(project.id);
    expect(number).toBe(2);
    expect(versions.map((v) => [v.number, v.content, v.source])).toEqual([[1, "Escribe.", "manual"], [2, "Prompt ajustado", "guided"]]);
  });

  it("NEXO-PROMPT-510: rechaza una propuesta si cambió la versión activa", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "P", baseText: "Escribe." });
    const service = new PromptImprovementService(projects, () => fakeProvider({}).provider);
    await projects.appendVersion({ projectId: project.id, content: "Otra versión", source: "manual" });

    await expect(service.confirm(project.id, 1, "Obsoleta")).rejects.toBeInstanceOf(PromptVersionConflictError);
    expect(await projects.listVersions(project.id)).toHaveLength(2);
  });
});
