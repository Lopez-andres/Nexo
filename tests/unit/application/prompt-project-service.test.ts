import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { PromptProjectService } from "@/application/prompt-project-service";
import { PromptProjectNotFoundError, PromptTextConflictError, ValidationError } from "@/domain/errors";
import { MAX_SAVED_PROMPTS } from "@/domain/prompt-project";
import { MAX_PROMPT_TEXT_LENGTH } from "@/domain/prompt-text";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

describe("PromptProjectService (SPEC-PROMPT-006)", () => {
  let service: PromptProjectService;
  const ownerId = randomUUID();

  beforeEach(() => {
    service = new PromptProjectService(new InMemoryPromptProjectRepository());
  });

  it("NEXO-PROMPT-609: crea el prompt con su texto exacto y un título tomado del comienzo limpio", async () => {
    const baseText = "  ## Tarea\n\nNecesito que escribas un correo.\n";
    const { project, text } = await service.createProject({ ownerId, baseText });
    expect(project).toMatchObject({ name: "Escribas un correo.", baseText });
    expect(text).toMatchObject({ content: baseText, revision: 1, source: "manual" });
  });

  it.each([
    ["baseText", { ownerId, baseText: "\n\t " }],
    ["baseText", { ownerId, baseText: "x".repeat(MAX_PROMPT_TEXT_LENGTH + 1) }],
    ["ownerId", { ownerId: "", baseText: "texto" }],
  ])("rechaza un prompt con %s inválido", async (field, input) => {
    await expect(service.createProject(input)).rejects.toMatchObject({ name: "ValidationError", field });
    expect(await service.listRecentProjects(ownerId)).toEqual([]);
  });

  it("NEXO-PROMPT-602: tras varios guardados solo queda el último texto y el original no cambia", async () => {
    const { project } = await service.createProject({ ownerId, baseText: "Original" });
    await service.saveText({ projectId: project.id, content: "Primero", source: "manual" }, 1);
    await service.saveText({ projectId: project.id, content: "Segundo", source: "guided" }, 2);

    const current = await service.getProject(project.id);
    expect(current.text).toMatchObject({ content: "Segundo", source: "guided", revision: 3 });
    expect(current.project.baseText).toBe("Original");
  });

  it("NEXO-PROMPT-605: rechaza guardar sobre un estado viejo", async () => {
    const { project } = await service.createProject({ ownerId, baseText: "Original" });
    await service.saveText({ projectId: project.id, content: "Nuevo", source: "manual" }, 1);
    await expect(service.saveText({ projectId: project.id, content: "Obsoleto", source: "manual" }, 1)).rejects.toBeInstanceOf(PromptTextConflictError);
    expect((await service.getProject(project.id)).text.content).toBe("Nuevo");
  });

  it("rechaza textos vacíos u orígenes no admitidos sin tocar lo guardado", async () => {
    const { project } = await service.createProject({ ownerId, baseText: "Original" });
    await expect(service.saveText({ projectId: project.id, content: "   ", source: "manual" }, 1)).rejects.toBeInstanceOf(ValidationError);
    await expect(service.saveText({ projectId: project.id, content: "x", source: "ai" as never }, 1)).rejects.toBeInstanceOf(ValidationError);
    expect((await service.getProject(project.id)).text.revision).toBe(1);
  });

  it("NEXO-PROMPT-614: la lista nunca pasa de 10 prompts", async () => {
    for (let index = 0; index < MAX_SAVED_PROMPTS + 3; index++) await service.createProject({ ownerId, baseText: `Prompt ${index}` });
    const names = (await service.listRecentProjects(ownerId)).map((project) => project.name);
    expect(names).toHaveLength(MAX_SAVED_PROMPTS);
    expect(names[0]).toBe("Prompt 12");
    expect(names.at(-1)).toBe("Prompt 3");
  });

  it("informa de prompts inexistentes", async () => {
    await expect(service.getProject(randomUUID())).rejects.toBeInstanceOf(PromptProjectNotFoundError);
  });
});
