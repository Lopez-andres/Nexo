import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { OwnedPromptProjects } from "@/application/owned-prompt-projects";
import { PromptProjectNotFoundError, UnauthenticatedError } from "@/domain/errors";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

describe("OwnedPromptProjects (NEXO-AUTH-007)", () => {
  const [ana, luis] = [randomUUID(), randomUUID()];
  let inner: InMemoryPromptProjectRepository;
  const as = (ownerId: string) => new OwnedPromptProjects(inner, { getCurrentOwnerId: async () => ownerId });

  beforeEach(() => { inner = new InMemoryPromptProjectRepository(); });

  it("cada persona trabaja con sus prompts", async () => {
    const { project } = await as(ana).createProject({ ownerId: ana, name: "Mío", baseText: "Texto" });
    const saved = await as(ana).saveCurrentText({ projectId: project.id, content: "Nuevo", source: "manual" }, 1);
    await as(ana).renameProject(project.id, "Otro título");
    await as(ana).recordActivity(project.id);
    expect(await as(ana).findCurrentText(project.id)).toEqual(saved);
    expect((await as(ana).listRecentProjects(ana, 10)).map(({ name }) => name)).toEqual(["Otro título"]);
  });

  it("un prompt ajeno no existe: ni se lee ni se cambia", async () => {
    const { project, text } = await as(ana).createProject({ ownerId: ana, name: "Privado", baseText: "Secreto" });
    const intruder = as(luis);
    expect(await intruder.findProjectById(project.id)).toBeNull();
    expect(await intruder.findCurrentText(project.id)).toBeNull();
    // Tampoco pidiendo la lista de otra persona ni creando a su nombre.
    expect(await intruder.listRecentProjects(ana, 10)).toEqual([]);
    expect((await intruder.createProject({ ownerId: ana, name: "x", baseText: "x" })).project.ownerId).toBe(luis);
    for (const attempt of [
      () => intruder.saveCurrentText({ projectId: project.id, content: "Robado", source: "manual" }, 1),
      () => intruder.renameProject(project.id, "Robado"),
      () => intruder.recordActivity(project.id),
    ]) await expect(attempt()).rejects.toBeInstanceOf(PromptProjectNotFoundError);
    expect(await inner.findCurrentText(project.id)).toEqual(text);
    expect((await inner.findProjectById(project.id))?.name).toBe("Privado");
  });

  it("sin sesión falla toda operación, también las de solo lectura", async () => {
    const { project } = await as(ana).createProject({ ownerId: ana, name: "x", baseText: "x" });
    const nobody = new OwnedPromptProjects(inner, { getCurrentOwnerId: async () => { throw new UnauthenticatedError(); } });
    for (const attempt of [
      () => nobody.findProjectById(project.id), () => nobody.findCurrentText(project.id), () => nobody.listRecentProjects(ana, 10),
      () => nobody.createProject({ ownerId: ana, name: "x", baseText: "x" }), () => nobody.recordActivity(project.id),
    ]) await expect(attempt()).rejects.toBeInstanceOf(UnauthenticatedError);
  });
});
