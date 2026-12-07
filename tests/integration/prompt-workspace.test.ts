import { randomUUID } from "node:crypto";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { handleCreateProject, handleSaveVersion } from "@/app/prompts/handlers";
import { PromptProjectService } from "@/application/prompt-project-service";
import { requireTestDatabaseUrl } from "@/config/env";
import {
  LOCAL_WORKSPACE_EMAIL,
  LocalWorkspaceOwnerProvider,
} from "@/infrastructure/persistence/local-workspace-owner";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";
import { PrismaPromptProjectRepository } from "@/infrastructure/persistence/prisma-prompt-project-repository";

/**
 * SPEC-PROMPT-002 contra PostgreSQL: creación, versionado y recuperación con
 * las mismas piezas que usa la aplicación (handlers + servicio + Prisma).
 */
const prisma = createPrismaClient(requireTestDatabaseUrl());
const service = new PromptProjectService(new PrismaPromptProjectRepository(prisma));
const deps = {
  service: () => service,
  owner: () => new LocalWorkspaceOwnerProvider(prisma),
};

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "prompt_versions", "prompt_projects", "users" RESTART IDENTITY CASCADE',
  );
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Espacio de trabajo del creador sobre PostgreSQL", () => {
  it("NEXO-PROMPT-203: persiste el proyecto y su v1 manual con el contenido base exacto", async () => {
    const baseText = "  Actúa como tutor.\n\n\tExplica «recursión» con un ejemplo 🧩  ";
    const result = await handleCreateProject(deps, { name: "Tutor", baseText });
    if (!result.ok) throw new Error("creación fallida");

    const project = await prisma.promptProject.findUniqueOrThrow({
      where: { id: result.data.projectId },
      include: { versions: true, owner: true },
    });
    expect(project.baseText).toBe(baseText);
    expect(project.owner.email).toBe(LOCAL_WORKSPACE_EMAIL);
    expect(project.versions).toHaveLength(1);
    expect(project.versions[0]).toMatchObject({ number: 1, content: baseText, source: "MANUAL" });
  });

  it("NEXO-PROMPT-205 y 206: versiona sin destruir y lo recupera todo desde una conexión nueva", async () => {
    const created = await handleCreateProject(deps, { name: "Correo", baseText: "Escribe un correo." });
    if (!created.ok) throw new Error("creación fallida");
    const { projectId } = created.data;

    expect(
      await handleSaveVersion(deps, { projectId, fromVersionNumber: 1, content: "Escribe un correo breve." }),
    ).toEqual({ ok: true, data: { versionNumber: 2 } });
    expect(
      await handleSaveVersion(deps, { projectId, fromVersionNumber: 2, content: "Escribe un correo breve y formal." }),
    ).toEqual({ ok: true, data: { versionNumber: 3 } });

    // Simula recargar o volver a abrir la ruta: otro cliente, sin estado en memoria.
    const reloaded = createPrismaClient(requireTestDatabaseUrl());
    try {
      const workspace = await new PromptProjectService(
        new PrismaPromptProjectRepository(reloaded),
      ).getWorkspace(projectId);

      expect(workspace.project).toMatchObject({ name: "Correo", baseText: "Escribe un correo." });
      expect(workspace.versions.map((v) => [v.number, v.content, v.source])).toEqual([
        [1, "Escribe un correo.", "manual"],
        [2, "Escribe un correo breve.", "manual"],
        [3, "Escribe un correo breve y formal.", "manual"],
      ]);
      expect(workspace.activeVersion?.number).toBe(3);
    } finally {
      await reloaded.$disconnect();
    }
  });

  it("la creación es atómica: si falla no queda ningún proyecto a medias", async () => {
    const repository = new PrismaPromptProjectRepository(prisma);
    await expect(
      repository.createProjectWithInitialVersion({
        ownerId: randomUUID(), // propietario inexistente: viola la clave foránea
        name: "Huérfano",
        baseText: "B",
      }),
    ).rejects.toThrow();

    expect(await prisma.promptProject.count()).toBe(0);
    expect(await prisma.promptVersion.count()).toBe(0);
  });

  it("NEXO-PROMPT-207: con la base inaccesible devuelve un error recuperable y no guarda nada", async () => {
    const created = await handleCreateProject(deps, { name: "P", baseText: "Texto" });
    if (!created.ok) throw new Error("creación fallida");

    // Puerto sin servicio: la conexión se rechaza de inmediato.
    const unreachable = createPrismaClient("postgresql://nexo@127.0.0.1:1/nexo_test");
    const brokenService = new PromptProjectService(new PrismaPromptProjectRepository(unreachable));
    const originalError = console.error;
    console.error = () => {};
    try {
      const result = await handleSaveVersion(
        { service: () => brokenService, owner: deps.owner },
        { projectId: created.data.projectId, fromVersionNumber: 1, content: "Texto editado" },
      );
      expect(result).toMatchObject({ ok: false, kind: "failure" });
    } finally {
      console.error = originalError;
      await unreachable.$disconnect();
    }

    expect(await service.listVersions(created.data.projectId)).toHaveLength(1);
  });

  it("el propietario de espacio local se crea una sola vez", async () => {
    const provider = new LocalWorkspaceOwnerProvider(prisma);
    const [a, b, c] = await Promise.all([
      provider.getCurrentOwnerId(),
      provider.getCurrentOwnerId(),
      provider.getCurrentOwnerId(),
    ]);
    expect(new Set([a, b, c]).size).toBe(1);
    expect(await prisma.user.count({ where: { email: LOCAL_WORKSPACE_EMAIL } })).toBe(1);
  });
});
