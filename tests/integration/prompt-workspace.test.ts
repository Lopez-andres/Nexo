import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { handleCreateProject, handleSaveText } from "@/app/prompts/handlers";
import { PromptProjectService } from "@/application/prompt-project-service";
import { requireTestDatabaseUrl } from "@/config/env";
import {
  LOCAL_WORKSPACE_EMAIL,
  LocalWorkspaceOwnerProvider,
} from "@/infrastructure/persistence/local-workspace-owner";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";
import { PrismaPromptProjectRepository } from "@/infrastructure/persistence/prisma-prompt-project-repository";

/**
 * Creación, guardado y recuperación de prompts contra PostgreSQL, con las
 * mismas piezas que usa la aplicación (handlers + servicio + Prisma).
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
  it("NEXO-PROMPT-203: persiste el prompt y su texto con el contenido exacto", async () => {
    const baseText = "  Actúa como tutor.\n\n\tExplica «recursión» con un ejemplo 🧩  ";
    const result = await handleCreateProject(deps, { baseText });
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

  it("NEXO-PROMPT-602: al volver a abrir aparece exactamente el último texto y ningún otro", async () => {
    const created = await handleCreateProject(deps, { baseText: "Escribe un correo." });
    if (!created.ok) throw new Error("creación fallida");
    const { projectId } = created.data;
    const save = (content: string, expectedRevision: number) => handleSaveText(deps, { projectId, content, source: "manual", expectedRevision });

    expect(await save("Escribe un correo breve.", 1)).toEqual({ ok: true, data: { revision: 2 } });
    expect(await save("Escribe un correo breve y formal.", 2)).toEqual({ ok: true, data: { revision: 3 } });

    // Simula recargar o volver a abrir la ruta: otro cliente, sin estado en memoria.
    const reloaded = createPrismaClient(requireTestDatabaseUrl());
    try {
      const { project, text } = await new PromptProjectService(new PrismaPromptProjectRepository(reloaded)).getProject(projectId);
      expect(project).toMatchObject({ name: "Escribe un correo.", baseText: "Escribe un correo." });
      expect(text).toMatchObject({ content: "Escribe un correo breve y formal.", revision: 3 });
      expect(await reloaded.promptVersion.count({ where: { projectId } })).toBe(1);
    } finally {
      await reloaded.$disconnect();
    }
  });

  it("el carácter nulo y los sustitutos sueltos no rompen el guardado", async () => {
    const created = await handleCreateProject(deps, { baseText: "a\u0000b \uD83D 🧩" });
    if (!created.ok) throw new Error("creación fallida");
    expect((await service.getProject(created.data.projectId)).text.content).toBe("ab \uFFFD 🧩");
  });

  it("NEXO-PROMPT-604: con la base inaccesible devuelve un error recuperable y no guarda nada", async () => {
    const created = await handleCreateProject(deps, { baseText: "Texto" });
    if (!created.ok) throw new Error("creación fallida");

    // Puerto sin servicio: la conexión se rechaza de inmediato.
    const unreachable = createPrismaClient("postgresql://nexo@127.0.0.1:1/nexo_test");
    const brokenService = new PromptProjectService(new PrismaPromptProjectRepository(unreachable));
    const originalError = console.error;
    console.error = () => {};
    try {
      const result = await handleSaveText(
        { service: () => brokenService },
        { projectId: created.data.projectId, expectedRevision: 1, source: "manual", content: "Texto editado" },
      );
      expect(result).toMatchObject({ ok: false, kind: "failure" });
    } finally {
      console.error = originalError;
      await unreachable.$disconnect();
    }

    expect((await service.getProject(created.data.projectId)).text).toMatchObject({ content: "Texto", revision: 1 });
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
