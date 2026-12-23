import { describe, expect, it, vi } from "vitest";

import { PromptTitleService } from "@/application/prompt-title-service";
import type { AiProvider, AiTextRequest } from "@/domain/ports/ai-provider";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

async function setup(payload: unknown) {
  const projects = new InMemoryPromptProjectRepository();
  const first = await projects.createProject({ ownerId: "o", name: "Necesito un correo", baseText: "Necesito un correo para mi jefe." });
  const second = await projects.createProject({ ownerId: "o", name: "Compara", baseText: `Compara portátiles. ${"x".repeat(5000)}` });
  const generateText = vi.fn(async (_request: AiTextRequest) => ({ text: typeof payload === "string" ? payload : JSON.stringify(payload), providerType: "anthropic" as const, model: "m" }));
  const provider: AiProvider = { type: "anthropic", generateText };
  return { projects, first: first.project.id, second: second.project.id, generateText, service: new PromptTitleService(projects, () => provider) };
}

describe("Títulos de los prompts existentes (SPEC-PROMPT-006)", () => {
  it("propone todos los títulos en una sola llamada y no guarda nada", async () => {
    const { service, projects, first, second, generateText } = await setup({ titles: [{ number: 1, title: "Comparación de portátiles" }, { number: 2, title: "Correo al jefe" }] });
    expect(await service.propose("o")).toEqual([
      { projectId: second, current: "Compara", proposed: "Comparación de portátiles" },
      { projectId: first, current: "Necesito un correo", proposed: "Correo al jefe" },
    ]);
    expect(generateText).toHaveBeenCalledOnce();
    expect(generateText.mock.calls[0]![0].input.length).toBeLessThan(2000);
    expect((await projects.findProjectById(first))?.name).toBe("Necesito un correo");
  });

  it.each([["texto que no es JSON", "nada"], ["una lista ausente", {}], ["títulos inválidos", { titles: [{ number: 1, title: "Uno" }, null] }]])(
    "conserva el título actual con %s", async (_label, payload) => {
      const { service } = await setup(payload);
      expect((await service.propose("o")).map((proposal) => proposal.proposed)).toEqual([null, null]);
    });

  it("sin prompts no llama a la IA", async () => {
    const { service, generateText } = await setup({});
    expect(await service.propose("otra persona")).toEqual([]);
    expect(generateText).not.toHaveBeenCalled();
  });

  it("aplica solo lo revisado y no pisa un título que cambió ni cambia el orden", async () => {
    const { service, projects, first, second } = await setup({});
    await projects.renameProject(second, "Título del análisis");
    const order = async () => (await projects.listRecentProjects("o", 5)).map((project) => project.id);
    const before = await order();
    expect(await service.apply([
      { projectId: first, current: "Necesito un correo", proposed: "Correo al jefe" },
      { projectId: second, current: "Compara", proposed: "Comparación de portátiles" },
      { projectId: "borrado", current: "x", proposed: "Un título" },
      { projectId: first, current: "Correo al jefe", proposed: null },
    ])).toBe(1);
    expect((await projects.findProjectById(first))?.name).toBe("Correo al jefe");
    expect((await projects.findProjectById(second))?.name).toBe("Título del análisis");
    expect(await order()).toEqual(before);
  });
});
