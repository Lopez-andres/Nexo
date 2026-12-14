import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { PromptProjectService } from "@/application/prompt-project-service";
import {
  PromptProjectNotFoundError,
  PromptVersionNotFoundError,
  PromptVersionConflictError,
  ValidationError,
} from "@/domain/errors";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

describe("PromptProjectService", () => {
  let service: PromptProjectService;
  const ownerId = randomUUID();

  beforeEach(() => {
    service = new PromptProjectService(new InMemoryPromptProjectRepository());
  });

  it("crea un proyecto recortando el nombre y conservando el texto base exacto", async () => {
    const project = await service.createProject({
      ownerId,
      name: "  Correo comercial  ",
      baseText: "  Escribe un correo.\n",
    });
    expect(project.name).toBe("Correo comercial");
    expect(project.baseText).toBe("  Escribe un correo.\n");
  });

  it.each([
    ["name", { ownerId, name: "   ", baseText: "texto" }],
    ["baseText", { ownerId, name: "Proyecto", baseText: "\n\t " }],
    ["ownerId", { ownerId: "", name: "Proyecto", baseText: "texto" }],
  ])("rechaza un proyecto con %s vacío", async (field, input) => {
    await expect(service.createProject(input)).rejects.toMatchObject({
      name: "ValidationError",
      field,
    });
  });

  it("NEXO-FOUNDATION-003: crear una versión no reemplaza el texto base del proyecto", async () => {
    const project = await service.createProject({ ownerId, name: "P", baseText: "Original" });
    const version = await service.addVersion(project.id, "Versión mejorada");

    expect(version).toMatchObject({ projectId: project.id, number: 1, source: "manual" });
    expect((await service.getProject(project.id)).baseText).toBe("Original");
  });

  it("NEXO-FOUNDATION-004: modificar una versión crea otra y la anterior sigue recuperable", async () => {
    const project = await service.createProject({ ownerId, name: "P", baseText: "Original" });
    const v1 = await service.addVersion(project.id, "Contenido v1");

    const v2 = await service.reviseVersion(project.id, v1.number, "Contenido v1 editado");

    expect(v2.number).toBe(2);
    expect(v2.id).not.toBe(v1.id);
    expect(await service.getVersion(project.id, 1)).toEqual(v1);
    expect((await service.getVersion(project.id, 1)).content).toBe("Contenido v1");
    expect((await service.listVersions(project.id)).map((v) => v.content)).toEqual([
      "Contenido v1",
      "Contenido v1 editado",
    ]);
  });

  it("rechaza guardar desde una versión que ya no está activa", async () => {
    const project = await service.createProjectWithInitialVersion({ ownerId, name: "P", baseText: "Original" });
    await service.saveNewVersion(project.project.id, 1, "Edición nueva");

    await expect(service.saveNewVersion(project.project.id, 1, "Edición obsoleta")).rejects.toBeInstanceOf(
      PromptVersionConflictError,
    );
    expect((await service.listVersions(project.project.id)).map((version) => version.content)).toEqual([
      "Original",
      "Edición nueva",
    ]);
  });

  it("las versiones devueltas son inmutables en memoria", async () => {
    const project = await service.createProject({ ownerId, name: "P", baseText: "B" });
    const v1 = await service.addVersion(project.id, "Contenido");
    expect(() => {
      (v1 as { content: string }).content = "alterado";
    }).toThrow(TypeError);
  });

  it("no permite revisar una versión inexistente", async () => {
    const project = await service.createProject({ ownerId, name: "P", baseText: "B" });
    await expect(service.reviseVersion(project.id, 7, "x")).rejects.toBeInstanceOf(
      PromptVersionNotFoundError,
    );
    expect(await service.listVersions(project.id)).toEqual([]);
  });

  it("rechaza versiones con contenido vacío u origen no admitido", async () => {
    const project = await service.createProject({ ownerId, name: "P", baseText: "B" });
    await expect(service.addVersion(project.id, "   ")).rejects.toBeInstanceOf(ValidationError);
    await expect(
      service.addVersion(project.id, "x", "ai" as unknown as "manual"),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("informa de proyectos inexistentes", async () => {
    await expect(service.getProject(randomUUID())).rejects.toBeInstanceOf(
      PromptProjectNotFoundError,
    );
  });
});
