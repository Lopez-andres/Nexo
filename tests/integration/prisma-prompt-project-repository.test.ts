import { randomUUID } from "node:crypto";

import { afterAll, describe, expect, it } from "vitest";

import { PromptProjectService } from "@/application/prompt-project-service";
import { requireTestDatabaseUrl } from "@/config/env";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";
import { PrismaPromptProjectRepository } from "@/infrastructure/persistence/prisma-prompt-project-repository";

import { describePromptProjectRepositoryContract } from "../support/prompt-project-repository.contract";

const prisma = createPrismaClient(requireTestDatabaseUrl());

async function resetData(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "prompt_versions", "prompt_projects", "users" RESTART IDENTITY CASCADE',
  );
}

async function createOwner(): Promise<string> {
  const user = await prisma.user.create({ data: { email: `owner-${randomUUID()}@example.com` } });
  return user.id;
}

afterAll(async () => {
  await prisma.$disconnect();
});

describePromptProjectRepositoryContract("PostgreSQL (Prisma)", async () => {
  await resetData();
  return { repository: new PrismaPromptProjectRepository(prisma), ownerId: await createOwner() };
});

describe("PrismaPromptProjectRepository: garantías de la base de datos", () => {
  it("asigna números únicos y consecutivos ante escrituras concurrentes", async () => {
    await resetData();
    const repository = new PrismaPromptProjectRepository(prisma);
    const project = await repository.createProject({
      ownerId: await createOwner(),
      name: "Concurrencia",
      baseText: "Base",
    });

    const created = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        repository.appendVersion({ projectId: project.id, content: `c${i}`, source: "manual" }),
      ),
    );

    // Todas las escrituras terminan, cada una con un número distinto y sin huecos.
    expect(created.map((v) => v.number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect((await repository.listVersions(project.id)).map((v) => v.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it("la base impide números de versión duplicados en un proyecto", async () => {
    await resetData();
    const owner = await createOwner();
    const project = await prisma.promptProject.create({
      data: { ownerId: owner, name: "P", baseText: "B" },
    });
    await prisma.promptVersion.create({
      data: { projectId: project.id, number: 1, content: "a", source: "MANUAL" },
    });
    await expect(
      prisma.promptVersion.create({
        data: { projectId: project.id, number: 1, content: "b", source: "MANUAL" },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("la base exige que el proyecto tenga un propietario existente", async () => {
    await resetData();
    const repository = new PrismaPromptProjectRepository(prisma);
    await expect(
      repository.createProject({ ownerId: randomUUID(), name: "Huérfano", baseText: "B" }),
    ).rejects.toThrow();
  });

  it("NEXO-FOUNDATION-004 de extremo a extremo: revisar crea otra versión y la anterior persiste", async () => {
    await resetData();
    const service = new PromptProjectService(new PrismaPromptProjectRepository(prisma));
    const project = await service.createProject({
      ownerId: await createOwner(),
      name: "Correo",
      baseText: "Escribe un correo de seguimiento.",
    });
    const v1 = await service.addVersion(project.id, "Correo de seguimiento, tono cordial.");
    const v2 = await service.reviseVersion(project.id, 1, "Correo de seguimiento, tono formal.");

    // Un cliente nuevo simula una lectura posterior, sin estado en memoria.
    const freshClient = createPrismaClient(requireTestDatabaseUrl());
    try {
      const freshService = new PromptProjectService(new PrismaPromptProjectRepository(freshClient));
      expect(await freshService.getVersion(project.id, 1)).toEqual(v1);
      expect(await freshService.getVersion(project.id, 2)).toEqual(v2);
      expect((await freshService.getProject(project.id)).baseText).toBe(
        "Escribe un correo de seguimiento.",
      );
    } finally {
      await freshClient.$disconnect();
    }
  });
});
