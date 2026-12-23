import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { PromptProjectNotFoundError } from "@/domain/errors";
import type { PromptProjectRepository } from "@/domain/ports/prompt-project-repository";

export interface RepositoryFixture {
  readonly repository: PromptProjectRepository;
  /** Id de un usuario existente que puede ser propietario de proyectos. */
  readonly ownerId: string;
}

/**
 * Contrato del puerto PromptProjectRepository. Toda implementación (memoria,
 * PostgreSQL) debe superar exactamente las mismas pruebas.
 */
export function describePromptProjectRepositoryContract(
  label: string,
  setup: () => Promise<RepositoryFixture>,
): void {
  describe(`Contrato PromptProjectRepository: ${label}`, () => {
    let repository: PromptProjectRepository;
    let ownerId: string;

    beforeEach(async () => {
      ({ repository, ownerId } = await setup());
    });

    const newProject = (baseText = "Resume este texto en tres viñetas.") =>
      repository.createProject({ ownerId, name: "Resumen", baseText });

    it("escribe y lee un proyecto conservando su texto base", async () => {
      const created = await newProject();
      const found = await repository.findProjectById(created.id);

      expect(found).toEqual(created);
      expect(found?.ownerId).toBe(ownerId);
      expect(found?.baseText).toBe("Resume este texto en tres viñetas.");
    });

    it("NEXO-PROMPT-203: crea el proyecto junto a su v1 manual con el texto base exacto", async () => {
      const baseText = "  Actúa como editor.\n\n\tRevisa «este» texto 📝  ";
      const { project, initialVersion } = await repository.createProjectWithInitialVersion({
        ownerId,
        name: "Editor",
        baseText,
      });

      expect(project.baseText).toBe(baseText);
      expect(initialVersion).toMatchObject({
        projectId: project.id,
        number: 1,
        content: baseText,
        source: "manual",
      });
      expect(await repository.findProjectById(project.id)).toEqual(project);
      expect(await repository.listVersions(project.id)).toEqual([initialVersion]);
    });

    it("NEXO-PROMPT-205: tras la v1 inicial, una versión nueva es v2 y v1 no cambia", async () => {
      const { project, initialVersion } = await repository.createProjectWithInitialVersion({
        ownerId,
        name: "P",
        baseText: "Base",
      });
      const v2 = await repository.appendVersion({
        projectId: project.id,
        content: "Base mejorada",
        source: "manual",
      });

      expect(v2.number).toBe(2);
      expect(await repository.findVersion(project.id, 1)).toEqual(initialVersion);
      expect((await repository.findProjectById(project.id))?.baseText).toBe("Base");
    });

    it("devuelve null para un proyecto inexistente", async () => {
      expect(await repository.findProjectById(randomUUID())).toBeNull();
    });

    it("NEXO-FOUNDATION-003: la versión queda relacionada con el proyecto y conserva el texto base", async () => {
      const project = await newProject();
      const version = await repository.appendVersion({
        projectId: project.id,
        content: "Resume el texto en tres viñetas de máximo 15 palabras.",
        source: "manual",
      });

      expect(version.projectId).toBe(project.id);
      expect(version.number).toBe(1);
      expect(version.source).toBe("manual");

      const reloaded = await repository.findProjectById(project.id);
      expect(reloaded?.baseText).toBe(project.baseText);
      expect(await repository.findVersion(project.id, 1)).toEqual(version);
    });

    it("numera las versiones de forma incremental y las lista en orden ascendente", async () => {
      const project = await newProject();
      for (const content of ["v1", "v2", "v3"]) {
        await repository.appendVersion({ projectId: project.id, content, source: "manual" });
      }

      const versions = await repository.listVersions(project.id);
      expect(versions.map((v) => v.number)).toEqual([1, 2, 3]);
      expect(versions.map((v) => v.content)).toEqual(["v1", "v2", "v3"]);
    });

    it("numera las versiones de forma independiente en cada proyecto", async () => {
      const a = await newProject();
      const b = await newProject();
      await repository.appendVersion({ projectId: a.id, content: "a1", source: "manual" });
      await repository.appendVersion({ projectId: a.id, content: "a2", source: "manual" });
      const b1 = await repository.appendVersion({ projectId: b.id, content: "b1", source: "manual" });

      expect(b1.number).toBe(1);
      expect(await repository.listVersions(b.id)).toHaveLength(1);
    });

    it("conserva el contenido exacto (espacios, saltos de línea y Unicode)", async () => {
      const content = "  Rol: analista 🧭\n\n\tTarea: «revisar» datos  ";
      const project = await newProject(content);
      const version = await repository.appendVersion({ projectId: project.id, content, source: "manual" });

      expect((await repository.findProjectById(project.id))?.baseText).toBe(content);
      expect((await repository.findVersion(project.id, version.number))?.content).toBe(content);
    });

    it("rechaza versiones para un proyecto inexistente", async () => {
      await expect(
        repository.appendVersion({ projectId: randomUUID(), content: "x", source: "manual" }),
      ).rejects.toBeInstanceOf(PromptProjectNotFoundError);
    });

    it("NEXO-PROMPT-315: concurrent expected-version writes create one guided version", async () => {
      const { project } = await repository.createProjectWithInitialVersion({ ownerId, name: "P", baseText: "Base" });
      const input = { projectId: project.id, content: "Draft", source: "guided" as const };
      const results = await Promise.allSettled([repository.appendVersionAfter(input, 1), repository.appendVersionAfter(input, 1)]);
      expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
      expect(await repository.listVersions(project.id)).toHaveLength(2);
    });

    it("devuelve null o lista vacía para versiones inexistentes", async () => {
      const project = await newProject();
      expect(await repository.findVersion(project.id, 1)).toBeNull();
      expect(await repository.listVersions(project.id)).toEqual([]);
      expect(await repository.listVersions(randomUUID())).toEqual([]);
    });

    it("NEXO-UI-003: lista los proyectos recientes del propietario por última actividad", async () => {
      const pause = () => new Promise((resolve) => setTimeout(resolve, 5));
      const first = await repository.createProjectWithInitialVersion({ ownerId, name: "Primero", baseText: "Uno" });
      await pause();
      const second = await repository.createProjectWithInitialVersion({ ownerId, name: "Segundo", baseText: "Dos" });
      await pause();
      await repository.appendVersion({ projectId: first.project.id, content: "Uno v2", source: "manual" });

      const recent = await repository.listRecentProjects(ownerId, 5);
      const ids = recent.map((item) => item.project.id);
      expect(ids.indexOf(first.project.id)).toBeLessThan(ids.indexOf(second.project.id));
      expect(recent.find((item) => item.project.id === first.project.id)?.versionCount).toBe(2);
      expect(recent.find((item) => item.project.id === second.project.id)?.versionCount).toBe(1);
      expect(await repository.listRecentProjects(ownerId, 1)).toHaveLength(1);
      expect(await repository.listRecentProjects(ownerId, 0)).toEqual([]);
      expect(await repository.listRecentProjects(randomUUID(), 5)).toEqual([]);
    });
  });
}
