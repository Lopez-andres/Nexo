import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { PromptProjectNotFoundError, PromptTextConflictError } from "@/domain/errors";
import type { PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import { MAX_SAVED_PROMPTS } from "@/domain/prompt-project";

export interface RepositoryFixture {
  readonly repository: PromptProjectRepository;
  /** Id de un usuario existente que puede ser propietario de prompts. */
  readonly ownerId: string;
  /** Otro usuario existente. */
  readonly otherOwnerId: string;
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
    let otherOwnerId: string;

    beforeEach(async () => {
      ({ repository, ownerId, otherOwnerId } = await setup());
    });

    const create = (baseText = "Resume este texto en tres viñetas.", owner = ownerId) =>
      repository.createProject({ ownerId: owner, name: baseText.trim().slice(0, 20), baseText });
    /** Los instantes se guardan en milisegundos: sin pausa, dos actividades pueden empatar. */
    const pause = () => new Promise((resolve) => setTimeout(resolve, 4));
    const createMany = async (count: number, owner = ownerId) => {
      const ids: string[] = [];
      for (let index = 1; index <= count; index++) {
        ids.push((await create(`Prompt ${index}`, owner)).project.id);
        await pause();
      }
      return ids;
    };
    const recentIds = async (owner = ownerId) => (await repository.listRecentProjects(owner, 50)).map((project) => project.id);

    it("NEXO-PROMPT-203: crea el prompt junto a su texto exacto (espacios, saltos y Unicode)", async () => {
      const baseText = "  Actúa como editor.\n\n\tRevisa «este» texto 📝  ";
      const { project, text } = await create(baseText);

      expect(project).toMatchObject({ ownerId, baseText });
      expect(text).toMatchObject({ projectId: project.id, revision: 1, content: baseText, source: "manual" });
      expect(await repository.findProjectById(project.id)).toEqual(project);
      expect(await repository.findCurrentText(project.id)).toEqual(text);
    });

    it("NEXO-PROMPT-602: guardar reemplaza el texto vigente y conserva el prompt original", async () => {
      const { project, text } = await create("Base");
      const saved = await repository.saveCurrentText({ projectId: project.id, content: "Base mejorada", source: "guided" }, 1);

      expect(saved).toEqual({ ...text, content: "Base mejorada", source: "guided", revision: 2 });
      expect(await repository.findCurrentText(project.id)).toEqual(saved);
      expect((await repository.findProjectById(project.id))?.baseText).toBe("Base");
    });

    it("NEXO-PROMPT-605: guardar sobre una revisión vieja no cambia nada", async () => {
      const { project } = await create();
      const saved = await repository.saveCurrentText({ projectId: project.id, content: "De otra pestaña", source: "manual" }, 1);

      await expect(repository.saveCurrentText({ projectId: project.id, content: "Atrasado", source: "manual" }, 1))
        .rejects.toBeInstanceOf(PromptTextConflictError);
      expect(await repository.findCurrentText(project.id)).toEqual(saved);
    });

    it("NEXO-PROMPT-615: de varios guardados simultáneos sobre el mismo estado solo gana uno", async () => {
      const { project } = await create();
      const results = await Promise.allSettled(Array.from({ length: 8 }, (_, index) =>
        repository.saveCurrentText({ projectId: project.id, content: `Texto ${index}`, source: "manual" }, 1)));

      const won = results.filter((result) => result.status === "fulfilled");
      expect(won).toHaveLength(1);
      for (const result of results) if (result.status === "rejected") expect(result.reason).toBeInstanceOf(PromptTextConflictError);
      expect(await repository.findCurrentText(project.id)).toEqual(won[0]!.value);
    });

    it("NEXO-PROMPT-614: conserva los 10 con actividad más reciente", async () => {
      const ids = await createMany(MAX_SAVED_PROMPTS);
      // El primero creado vuelve a usarse: el más antiguo sin uso pasa a ser el segundo.
      await repository.saveCurrentText({ projectId: ids[0]!, content: "Editado", source: "manual" }, 1);
      await pause();
      const { project } = await create("Uno más");

      expect(await recentIds()).toEqual([project.id, ids[0], ...ids.slice(2).reverse()]);
      expect(await repository.findProjectById(ids[1]!)).toBeNull();
      expect(await repository.findCurrentText(ids[1]!)).toBeNull();
    });

    it("NEXO-PROMPT-614: los prompts de otra persona no cuentan ni se borran", async () => {
      const others = await createMany(2, otherOwnerId);
      await createMany(MAX_SAVED_PROMPTS + 1);

      expect(await recentIds()).toHaveLength(MAX_SAVED_PROMPTS);
      expect(await recentIds(otherOwnerId)).toEqual(others.reverse());
    });

    it("NEXO-UI-017: ordena por última actividad; leer o poner título no la cambia", async () => {
      const [first, second, third] = await createMany(3);
      await repository.recordActivity(first!);
      await pause();
      await repository.renameProject(second!, "Título nuevo");
      await repository.findCurrentText(third!);

      const recent = await repository.listRecentProjects(ownerId, 5);
      expect(recent.map((project) => project.id)).toEqual([first, third, second]);
      expect(recent[2]!.name).toBe("Título nuevo");
      expect(await repository.listRecentProjects(ownerId, 1)).toHaveLength(1);
      expect(await repository.listRecentProjects(ownerId, 0)).toEqual([]);
      expect(await repository.listRecentProjects(randomUUID(), 5)).toEqual([]);
    });

    it("un prompt inexistente no se encuentra ni se puede cambiar", async () => {
      for (const id of [randomUUID(), "no-es-uuid"]) {
        expect(await repository.findProjectById(id)).toBeNull();
        expect(await repository.findCurrentText(id)).toBeNull();
        await expect(repository.saveCurrentText({ projectId: id, content: "x", source: "manual" }, 1)).rejects.toBeInstanceOf(PromptProjectNotFoundError);
        await expect(repository.renameProject(id, "x")).rejects.toBeInstanceOf(PromptProjectNotFoundError);
        await expect(repository.recordActivity(id)).rejects.toBeInstanceOf(PromptProjectNotFoundError);
      }
    });
  });
}
