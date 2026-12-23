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

import { validAnalysisPayload, validAnalyzerPayload } from "../support/analysis-fixtures";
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

async function editedPrompt() {
  const owner = await prisma.user.create({ data: { email: `o-${randomUUID()}@example.com` } });
  const { project } = await projects.createProject({ ownerId: owner.id, baseText: "Resume el artículo." });
  const text = await projects.saveText({ projectId: project.id, content: "Resume el artículo en tres viñetas.", source: "manual" }, 1);
  return { projectId: project.id, textId: text.id };
}

const simulatedAnalyzer = (payload: unknown = validAnalyzerPayload()): PromptAnalyzer => ({
  analyze: vi.fn(async () => ({ providerType: "anthropic" as const, model: "modelo-simulado", payload })),
});

beforeEach(reset);
afterAll(async () => {
  await prisma.$disconnect();
});

describePromptAnalysisRepositoryContract("PostgreSQL (Prisma)", async () => {
  await reset();
  return { repository: analysisRepository, ...(await editedPrompt()) };
});

describe("Análisis de prompts sobre PostgreSQL", () => {
  it("NEXO-AI-002 y 009: persiste el análisis del texto vigente y su título, y los recupera desde otra conexión", async () => {
    const { projectId, textId } = await editedPrompt();
    const service = new PromptAnalysisService(projectRepository, analysisRepository, () => simulatedAnalyzer());

    const { analysis: saved, title } = await service.analyze(projectId);
    expect(saved).toMatchObject({ sourceTextId: textId, sourceRevision: 2 });
    expect((await projects.getProject(projectId)).project.name).toBe(title);
    expect(title).toBe("Resumen de un artículo");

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
    const { projectId } = await editedPrompt();
    const payload = validAnalysisPayload();
    payload.sections[1]!.text = null as never; // complete sin texto
    const service = new PromptAnalysisService(projectRepository, analysisRepository, () => simulatedAnalyzer(payload));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await handleAnalyzePrompt(() => service, { projectId });

    expect(result).toMatchObject({ ok: false, kind: "invalid_response" });
    expect(await prisma.promptAnalysis.count()).toBe(0);
    const { project, text } = await projects.getProject(projectId);
    expect(project.name).toBe("Resume el artículo.");
    expect(text).toMatchObject({ content: "Resume el artículo en tres viñetas.", revision: 2 });
    vi.restoreAllMocks();
  });

  it("NEXO-AI-007: sin configuración de IA no se guarda nada y el proyecto sigue legible", async () => {
    const { projectId } = await editedPrompt();
    const { createAnthropicPromptAnalyzer } = await import("@/infrastructure/ai/anthropic-prompt-analyzer");
    const service = new PromptAnalysisService(projectRepository, analysisRepository, () =>
      createAnthropicPromptAnalyzer({}),
    );

    const result = await handleAnalyzePrompt(() => service, { projectId });

    expect(result).toMatchObject({ ok: false, kind: "configuration" });
    expect(await prisma.promptAnalysis.count()).toBe(0);
    expect(await service.getLatestAnalysis(projectId)).toBeNull();
  });

  it("la base impide asociar un análisis al texto de otro prompt", async () => {
    const a = await editedPrompt();
    const b = await editedPrompt();
    await expect(
      prisma.promptAnalysis.create({
        data: {
          projectId: a.projectId,
          sourceVersionId: b.textId,
          sourceNumber: 2,
          providerType: "anthropic",
          model: "m",
          language: "es",
          sections: [],
        },
      }),
    ).rejects.toThrow();
  });

  it("un registro alterado en la base no entra al dominio", async () => {
    const { projectId, textId } = await editedPrompt();
    await prisma.promptAnalysis.create({
      data: { projectId, sourceVersionId: textId, sourceNumber: 2, providerType: "anthropic", model: "m", language: "es", sections: [] },
    });
    await expect(analysisRepository.findLatestByProject(projectId)).rejects.toThrow(/contrato/);
  });
});
