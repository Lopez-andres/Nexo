import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  EMPTY_PROMPT_MESSAGE,
  EMPTY_TEXT_MESSAGE,
  handleCreateProject,
  handleSaveText,
  SAVE_FAILURE_MESSAGE,
  TOO_LONG_MESSAGE,
  type PromptActionDependencies,
} from "@/app/prompts/handlers";
import { PromptProjectService } from "@/application/prompt-project-service";
import { MAX_PROMPT_TEXT_LENGTH } from "@/domain/prompt-text";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

const SECRET = "p4ss-NoDebeAparecer";

describe("Acciones del creador de prompts", () => {
  let repository: InMemoryPromptProjectRepository;
  let service: PromptProjectService;
  let deps: PromptActionDependencies;
  const ownerId = randomUUID();

  beforeEach(() => {
    repository = new InMemoryPromptProjectRepository();
    service = new PromptProjectService(repository);
    deps = { service: () => service, owner: () => ({ getCurrentOwnerId: async () => ownerId }) };
  });

  afterEach(() => vi.restoreAllMocks());

  async function create(baseText = "Original") {
    const created = await handleCreateProject(deps, { baseText });
    if (!created.ok) throw new Error("creación fallida");
    return created.data.projectId;
  }

  it.each([["vacío", ""], ["solo espacios", " \n\t"], ["un tipo no válido", null]])(
    "NEXO-PROMPT-202: no crea un prompt con texto %s", async (_label, baseText) => {
      expect(await handleCreateProject(deps, { baseText })).toEqual({ ok: false, kind: "validation", message: EMPTY_PROMPT_MESSAGE });
      expect(await service.listRecentProjects(ownerId)).toEqual([]);
    });

  it("NEXO-PROMPT-203: crea el prompt con el contenido exacto y devuelve su título", async () => {
    const baseText = "  Resume el texto.\n\n  Usa viñetas.  ";
    const result = await handleCreateProject(deps, { baseText });
    expect(result).toMatchObject({ ok: true, data: { title: "Resume el texto." } });
    if (!result.ok) return;
    expect(await service.getProject(result.data.projectId)).toMatchObject({ project: { ownerId, baseText }, text: { content: baseText } });
  });

  it("NEXO-PROMPT-601: guarda el texto y devuelve su revisión", async () => {
    const projectId = await create();
    expect(await handleSaveText(deps, { projectId, content: "Con tono formal.", source: "guided", expectedRevision: 1 })).toEqual({ ok: true, data: { revision: 2 } });
    expect((await service.getProject(projectId)).text).toMatchObject({ content: "Con tono formal.", source: "guided" });
  });

  it("NEXO-PROMPT-605: en un conflicto devuelve lo guardado y no lo sobrescribe", async () => {
    const projectId = await create();
    await handleSaveText(deps, { projectId, content: "De otra pestaña", source: "manual", expectedRevision: 1 });

    expect(await handleSaveText(deps, { projectId, content: "Atrasado", source: "manual", expectedRevision: 1 }))
      .toEqual({ ok: false, kind: "conflict", current: { content: "De otra pestaña", revision: 2, source: "manual" } });
    expect((await service.getProject(projectId)).text.content).toBe("De otra pestaña");
  });

  it("no guarda un texto vacío ni uno demasiado largo", async () => {
    const projectId = await create();
    const save = (content: unknown) => handleSaveText(deps, { projectId, content, source: "manual", expectedRevision: 1 });
    expect(await save("  ")).toEqual({ ok: false, kind: "validation", message: EMPTY_TEXT_MESSAGE });
    expect(await save(5)).toEqual({ ok: false, kind: "validation", message: EMPTY_TEXT_MESSAGE });
    expect(await save("x".repeat(MAX_PROMPT_TEXT_LENGTH + 1))).toEqual({ ok: false, kind: "validation", message: TOO_LONG_MESSAGE });
    expect(await handleCreateProject(deps, { baseText: "x".repeat(MAX_PROMPT_TEXT_LENGTH + 1) })).toMatchObject({ ok: false, message: TOO_LONG_MESSAGE });
    expect((await service.getProject(projectId)).text.revision).toBe(1);
  });

  it("informa si el prompt no existe o los datos no son válidos", async () => {
    expect(await handleSaveText(deps, { projectId: randomUUID(), content: "x", source: "manual", expectedRevision: 1 })).toMatchObject({ ok: false, kind: "not_found" });
    expect(await handleSaveText(deps, { projectId: 7, content: "x", source: "manual", expectedRevision: 1 })).toMatchObject({ ok: false, kind: "not_found" });
    expect(await handleSaveText(deps, { projectId: randomUUID(), content: "x", source: "manual", expectedRevision: "1" })).toMatchObject({ ok: false, kind: "not_found" });
  });

  describe("NEXO-PROMPT-604: fallo de persistencia", () => {
    const dbError = () => new Error(`connect ECONNREFUSED postgresql://nexo:${SECRET}@db:5432/nexo`);

    it("al crear: error recuperable que no filtra detalles", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(repository, "createProject").mockRejectedValue(dbError());

      const result = await handleCreateProject(deps, { baseText: "Texto" });

      expect(result).toEqual({ ok: false, kind: "failure", message: SAVE_FAILURE_MESSAGE });
      expect(errorSpy).toHaveBeenCalled();
      for (const call of errorSpy.mock.calls) expect(call.join(" ")).not.toContain(SECRET);
    });

    it("al guardar: error recuperable y lo guardado no cambia", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const projectId = await create();
      vi.spyOn(repository, "saveCurrentText").mockRejectedValue(dbError());

      expect(await handleSaveText(deps, { projectId, content: "Editado", source: "manual", expectedRevision: 1 }))
        .toEqual({ ok: false, kind: "failure", message: SAVE_FAILURE_MESSAGE });
      expect((await service.getProject(projectId)).text.content).toBe("Original");
    });

    it("si falta la configuración de la base, el fallo también es recuperable", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const service = () => { throw new Error("Falta la variable de entorno DATABASE_URL."); };
      expect(await handleSaveText({ service }, { projectId: randomUUID(), content: "x", source: "manual", expectedRevision: 1 })).toMatchObject({ ok: false, kind: "failure" });
      expect(await handleCreateProject({ ...deps, service }, { baseText: "x" })).toMatchObject({ ok: false, kind: "failure" });
    });
  });
});
