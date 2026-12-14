import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FIELD_MESSAGES,
  handleCreateProject,
  handleSaveVersion,
  SAVE_FAILURE_MESSAGE,
  VERSION_CONFLICT_MESSAGE,
  validateProjectFields,
  type FieldName,
  type PromptActionDependencies,
} from "@/app/prompts/handlers";
import { PromptProjectService } from "@/application/prompt-project-service";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

const SECRET = "p4ss-NoDebeAparecer";

describe("Acciones del creador de prompts (SPEC-PROMPT-002)", () => {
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

  describe("NEXO-PROMPT-202: validación de campos obligatorios", () => {
    const cases: [string, { name: unknown; baseText: unknown }, FieldName[]][] = [
      ["nombre vacío", { name: "", baseText: "texto" }, ["name"]],
      ["nombre solo espacios", { name: "   ", baseText: "texto" }, ["name"]],
      ["prompt base vacío", { name: "P", baseText: "" }, ["baseText"]],
      ["prompt base solo espacios", { name: "P", baseText: " \n\t" }, ["baseText"]],
      ["ambos vacíos", { name: "", baseText: "" }, ["baseText", "name"]],
      ["tipos no válidos", { name: 42, baseText: null }, ["baseText", "name"]],
    ];

    it.each(cases)("bloquea la creación con %s y no persiste nada", async (_label, input, fields) => {
      const create = vi.spyOn(repository, "createProjectWithInitialVersion");
      const result = await handleCreateProject(deps, input);

      expect(result).toMatchObject({ ok: false, kind: "validation" });
      if (!result.ok && result.kind === "validation") {
        expect(Object.keys(result.fieldErrors).sort()).toEqual(fields);
        for (const field of fields) expect(result.fieldErrors[field]).toBe(FIELD_MESSAGES[field]);
      }
      expect(create).not.toHaveBeenCalled();
    });

    it("la validación de cliente y la de servidor usan la misma regla", () => {
      expect(validateProjectFields({ name: "P", baseText: "x" })).toEqual({});
      expect(validateProjectFields({ name: " ", baseText: "x" })).toEqual({
        name: FIELD_MESSAGES.name,
      });
    });
  });

  it("NEXO-PROMPT-203: crea el proyecto y una v1 manual con el contenido base exacto", async () => {
    const baseText = "  Resume el texto.\n\n  Usa viñetas.  ";
    const result = await handleCreateProject(deps, { name: "  Resumen  ", baseText });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const workspace = await service.getWorkspace(result.data.projectId);
    expect(workspace.project).toMatchObject({ ownerId, name: "Resumen", baseText });
    expect(workspace.versions).toHaveLength(1);
    expect(workspace.activeVersion).toMatchObject({ number: 1, content: baseText, source: "manual" });
  });

  it("NEXO-PROMPT-205: guardar crea v2, la deja activa y v1 permanece intacta", async () => {
    const created = await handleCreateProject(deps, { name: "P", baseText: "Original" });
    if (!created.ok) throw new Error("creación fallida");
    const { projectId } = created.data;

    const saved = await handleSaveVersion(deps, {
      projectId,
      fromVersionNumber: 1,
      content: "Original, con tono formal.",
    });

    expect(saved).toEqual({ ok: true, data: { versionNumber: 2 } });
    const workspace = await service.getWorkspace(projectId);
    expect(workspace.versions.map((v) => [v.number, v.content])).toEqual([
      [1, "Original"],
      [2, "Original, con tono formal."],
    ]);
    expect(workspace.activeVersion?.number).toBe(2);
    expect(workspace.project.baseText).toBe("Original");
  });

  it("informa que hay que recargar si el usuario guarda desde una versión obsoleta", async () => {
    const created = await handleCreateProject(deps, { name: "P", baseText: "Original" });
    if (!created.ok) throw new Error("creación fallida");
    await handleSaveVersion(deps, { projectId: created.data.projectId, fromVersionNumber: 1, content: "Actual" });

    const staleSave = await handleSaveVersion(deps, {
      projectId: created.data.projectId,
      fromVersionNumber: 1,
      content: "Obsoleta",
    });

    expect(staleSave).toEqual({ ok: false, kind: "failure", message: VERSION_CONFLICT_MESSAGE });
    expect(VERSION_CONFLICT_MESSAGE).toContain("Copia el texto de tu editor antes de recargar");
    expect(await service.listVersions(created.data.projectId)).toHaveLength(2);
  });

  it("rechaza guardar contenido vacío sin crear versión", async () => {
    const created = await handleCreateProject(deps, { name: "P", baseText: "Original" });
    if (!created.ok) throw new Error("creación fallida");

    const saved = await handleSaveVersion(deps, {
      projectId: created.data.projectId,
      fromVersionNumber: 1,
      content: "   ",
    });

    expect(saved).toEqual({
      ok: false,
      kind: "validation",
      fieldErrors: { content: FIELD_MESSAGES.content },
    });
    expect(await service.listVersions(created.data.projectId)).toHaveLength(1);
  });

  it("informa si el proyecto o la versión de origen no existen", async () => {
    expect(
      await handleSaveVersion(deps, { projectId: randomUUID(), fromVersionNumber: 1, content: "x" }),
    ).toMatchObject({ ok: false, kind: "not_found" });
    expect(
      await handleSaveVersion(deps, { projectId: 7, fromVersionNumber: "1", content: "x" }),
    ).toMatchObject({ ok: false, kind: "not_found" });
  });

  describe("NEXO-PROMPT-207: fallo de persistencia", () => {
    const dbError = () => new Error(`connect ECONNREFUSED postgresql://nexo:${SECRET}@db:5432/nexo`);

    it("al crear: error recuperable, no afirma que se guardó y no filtra detalles", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(repository, "createProjectWithInitialVersion").mockRejectedValue(dbError());

      const result = await handleCreateProject(deps, { name: "P", baseText: "Texto" });

      expect(result).toEqual({ ok: false, kind: "failure", message: SAVE_FAILURE_MESSAGE });
      expect(JSON.stringify(result)).not.toContain(SECRET);
      expect(errorSpy).toHaveBeenCalled();
      for (const call of errorSpy.mock.calls) expect(call.join(" ")).not.toContain(SECRET);
    });

    it("al guardar: error recuperable y no queda ninguna versión nueva", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const created = await handleCreateProject(deps, { name: "P", baseText: "Texto" });
      if (!created.ok) throw new Error("creación fallida");
      const append = vi.spyOn(repository, "appendVersion").mockRejectedValue(dbError());

      const result = await handleSaveVersion(deps, {
        projectId: created.data.projectId,
        fromVersionNumber: 1,
        content: "Texto editado",
      });

      expect(result).toEqual({ ok: false, kind: "failure", message: SAVE_FAILURE_MESSAGE });
      append.mockRestore();
      expect(await service.listVersions(created.data.projectId)).toHaveLength(1);
    });

    it("si falta la configuración de la base, el fallo también es recuperable", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const broken: PromptActionDependencies = {
        service: () => {
          throw new Error("Falta la variable de entorno DATABASE_URL.");
        },
        owner: deps.owner,
      };
      expect(
        await handleSaveVersion(broken, { projectId: randomUUID(), fromVersionNumber: 1, content: "x" }),
      ).toMatchObject({ ok: false, kind: "failure" });
    });
  });
});
