import { randomUUID } from "node:crypto";

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { handleAnalyzePrompt } from "@/app/prompts/analysis-handlers";
import { PromptAnalysisService } from "@/application/prompt-analysis-service";
import { PromptProjectService } from "@/application/prompt-project-service";
import { requireTestDatabaseUrl } from "@/config/env";
import type { PromptAnalyzer } from "@/domain/ports/prompt-analyzer";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";
import { PrismaPromptAnalysisRepository } from "@/infrastructure/persistence/prisma-prompt-analysis-repository";
import { PrismaPromptProjectRepository } from "@/infrastructure/persistence/prisma-prompt-project-repository";

import { validAnalysisPayload } from "../support/analysis-fixtures";
import { describePromptAnalysisRepositoryContract } from "../support/prompt-analysis-repository.contract";

/**
 * SPEC-AI-001 contra PostgreSQL. El proveedor está SIMULADO: estas pruebas
 * verifican persistencia, asociación y recuperación, no una llamada real.
 */
const prisma = createPrismaClient(requireTestDatabaseUrl());
const projectRepository = new PrismaPromptProjectRepository(prisma);
const analysisRepository = new PrismaPromptAnalysisRepository(prisma);
const projects = new PromptProjectService(projectRepository);

async function reset(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "prompt_analyses", "prompt_versions", "prompt_projects", "users" RESTART IDENTITY CASCADE',
  );
}

async function projectWithTwoVersions() {
  const owner = await prisma.user.create({ data: { email: `o-${randomUUID()}@example.com` } });
  const { project, initialVersion } = await projects.createProjectWithInitialVersion({
    ownerId: owner.id,
    name: "Resumen",
    baseText: "Resume el artículo.",
  });
  const v2 = await projects.saveNewVersion(project.id, 1, "Resume el artículo en tres viñetas.");
  return { projectId: project.id, versionIds: [initialVersion.id, v2.id] as [string, string] };
}

const simulatedAnalyzer = (payload: unknown = validAnalysisPayload()): PromptAnalyzer => ({
  analyze: vi.fn(async () => ({ providerType: "anthropic" as const, model: "modelo-simulado", payload })),
});

beforeEach(reset);
afterAll(async () => {
  await prisma.$disconnect();
});

describePromptAnalysisRepositoryContract("PostgreSQL (Prisma)", async () => {
  await reset();
  return { repository: analysisRepository, ...(await projectWithTwoVersions()) };
});

describe("Análisis de prompts sobre PostgreSQL", () => {
  it("NEXO-AI-002 y 009: persiste el análisis de la versión activa y lo recupera desde otra conexión", async () => {
    const { projectId, versionIds } = await projectWithTwoVersions();
    const service = new PromptAnalysisService(projectRepository, analysisRepository, () => simulatedAnalyzer());

    const saved = await service.analyzeActiveVersion(projectId);
    expect(saved.sourceVersionId).toBe(versionIds[1]);

    // Simula recargar la pantalla: otra conexión, sin estado en memoria.
    const reloaded = createPrismaClient(requireTestDatabaseUrl());
    try {
      const latest = await new PrismaPromptAnalysisRepository(reloaded).findLatestByProject(projectId);
      expect(latest).toEqual(saved);
      expect(latest?.sections.map((s) => s.key)).toEqual([
        "role", "task", "audience", "context", "tone", "format", "examples",
      ]);
    } finally {
      await reloaded.$disconnect();
    }

    const row = await prisma.promptAnalysis.findUniqueOrThrow({ where: { id: saved.id } });
    expect(row).toMatchObject({ providerType: "anthropic", model: "modelo-simulado", language: "es" });
  });

  it("NEXO-AI-006: un esquema incorrecto no se persiste y el workspace queda intacto", async () => {
    const { projectId } = await projectWithTwoVersions();
    const payload = validAnalysisPayload();
    payload.sections[1]!.text = null as never; // complete sin texto
    const service = new PromptAnalysisService(projectRepository, analysisRepository, () => simulatedAnalyzer(payload));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await handleAnalyzePrompt(() => service, { projectId });

    expect(result).toMatchObject({ ok: false, kind: "invalid_response" });
    expect(await prisma.promptAnalysis.count()).toBe(0);
    const workspace = await projects.getWorkspace(projectId);
    expect(workspace.versions.map((v) => v.content)).toEqual([
      "Resume el artículo.",
      "Resume el artículo en tres viñetas.",
    ]);
    vi.restoreAllMocks();
  });

  it("NEXO-AI-007: sin configuración de IA no se guarda nada y el proyecto sigue legible", async () => {
    const { projectId } = await projectWithTwoVersions();
    const { createAnthropicPromptAnalyzer } = await import("@/infrastructure/ai/anthropic-prompt-analyzer");
    const service = new PromptAnalysisService(projectRepository, analysisRepository, () =>
      createAnthropicPromptAnalyzer({}),
    );

    const result = await handleAnalyzePrompt(() => service, { projectId });

    expect(result).toMatchObject({ ok: false, kind: "configuration" });
    expect(await prisma.promptAnalysis.count()).toBe(0);
    expect(await service.getLatestAnalysis(projectId)).toBeNull();
  });

  it("la base impide asociar un análisis a una versión de otro proyecto", async () => {
    const a = await projectWithTwoVersions();
    const b = await projectWithTwoVersions();
    await expect(
      prisma.promptAnalysis.create({
        data: {
          projectId: a.projectId,
          sourceVersionId: b.versionIds[0],
          providerType: "anthropic",
          model: "m",
          language: "es",
          sections: [],
        },
      }),
    ).rejects.toThrow();
  });

  it("un registro alterado en la base no entra al dominio", async () => {
    const { projectId, versionIds } = await projectWithTwoVersions();
    await prisma.promptAnalysis.create({
      data: { projectId, sourceVersionId: versionIds[0], providerType: "anthropic", model: "m", language: "es", sections: [] },
    });
    await expect(analysisRepository.findLatestByProject(projectId)).rejects.toThrow(/contrato/);
  });
});
