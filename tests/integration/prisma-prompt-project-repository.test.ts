import { randomUUID } from "node:crypto";

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { requireTestDatabaseUrl } from "@/config/env";
import { PromptProjectNotFoundError, PromptTextConflictError, ValidationError } from "@/domain/errors";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";
import { MAX_SAVED_PROMPTS } from "@/domain/prompt-project";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";
import { PrismaPromptAnalysisRepository } from "@/infrastructure/persistence/prisma-prompt-analysis-repository";
import { PrismaPromptDraftRepository } from "@/infrastructure/persistence/prisma-prompt-draft-repository";
import { PrismaPromptProjectRepository } from "@/infrastructure/persistence/prisma-prompt-project-repository";

import { validAnalysisPayload } from "../support/analysis-fixtures";
import { describePromptProjectRepositoryContract } from "../support/prompt-project-repository.contract";

const prisma = createPrismaClient(requireTestDatabaseUrl());
const repository = new PrismaPromptProjectRepository(prisma);
const analyses = new PrismaPromptAnalysisRepository(prisma);
const drafts = new PrismaPromptDraftRepository(prisma);

async function resetData(): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "prompt_versions", "prompt_projects", "users" RESTART IDENTITY CASCADE');
}

async function createOwner(): Promise<string> {
  return (await prisma.user.create({ data: { email: `owner-${randomUUID()}@example.com` } })).id;
}

const createPrompt = (ownerId: string, baseText: string) => repository.createProject({ ownerId, name: baseText, baseText });

/** Prompt con análisis, decisiones y ajustes antiguos: todo lo que debe desaparecer con él. */
async function createFullPrompt(ownerId: string, baseText: string) {
  const { project, text } = await createPrompt(ownerId, baseText);
  const analysis = await analyses.save({
    projectId: project.id, sourceTextId: text.id, sourceRevision: 1, providerType: "anthropic", model: "m",
    ...parsePromptAnalysisResult(validAnalysisPayload()),
  });
  await drafts.saveDecision(analysis, { sectionKey: "task", state: "confirmed", selectedOptions: [], customText: null, editedText: null });
  await prisma.promptDraftSettings.create({ data: { analysisId: analysis.id, maxWords: 200 } });
  return { project, analysis };
}

const rowCounts = async () => ({
  projects: await prisma.promptProject.count(),
  texts: await prisma.promptVersion.count(),
  analyses: await prisma.promptAnalysis.count(),
  decisions: await prisma.promptSectionDecision.count(),
  settings: await prisma.promptDraftSettings.count(),
});

beforeEach(resetData);
afterAll(async () => {
  await prisma.$disconnect();
});

describePromptProjectRepositoryContract("PostgreSQL (Prisma)", async () => {
  await resetData();
  return { repository, ownerId: await createOwner(), otherOwnerId: await createOwner() };
});

describe("PrismaPromptProjectRepository: garantías de la base de datos", () => {
  it("NEXO-PROMPT-602: guardar no acumula filas", async () => {
    const { project } = await createPrompt(await createOwner(), "Base");
    for (let revision = 1; revision <= 5; revision++) {
      await repository.saveCurrentText({ projectId: project.id, content: `Texto ${revision}`, source: "manual" }, revision);
    }
    expect(await prisma.promptVersion.findMany({ where: { projectId: project.id } })).toMatchObject([{ number: 6, content: "Texto 5" }]);
  });

  it("NEXO-PROMPT-706: el análisis sigue vigente si solo cambia el límite de palabras", async () => {
    const { project } = await createFullPrompt(await createOwner(), "Base");
    const save = (content: string, revision: number) => repository.saveCurrentText({ projectId: project.id, content, source: "manual" }, revision);
    const sourceRevision = async () => (await analyses.findLatestByProject(project.id))?.sourceRevision;
    await save("Base\n\nLímite de palabras en la respuesta: 200.", 1);
    expect(await sourceRevision()).toBe(2);
    await save("Base", 2);
    expect(await sourceRevision()).toBe(3);
    await save("Base corregida", 3);
    expect(await sourceRevision()).toBe(3);
    // Ya atrasado, cambiar el límite no lo pone al día.
    await save("Base corregida\n\nLímite de palabras en la respuesta: 200.", 4);
    expect(await sourceRevision()).toBe(3);
  });

  it("la base impide dos textos con el mismo número en un prompt", async () => {
    const { project } = await createPrompt(await createOwner(), "Base");
    await expect(prisma.promptVersion.create({ data: { projectId: project.id, number: 1, content: "b", source: "MANUAL" } }))
      .rejects.toMatchObject({ code: "P2002" });
  });

  it("NEXO-PROMPT-614: el prompt que sale del límite se va con todos sus datos", async () => {
    const ownerId = await createOwner();
    const oldest = await createFullPrompt(ownerId, "El más antiguo");
    const kept = await createFullPrompt(ownerId, "Se queda");
    for (let index = 2; index < MAX_SAVED_PROMPTS; index++) await createPrompt(ownerId, `Prompt ${index}`);
    expect(await rowCounts()).toEqual({ projects: 10, texts: 10, analyses: 2, decisions: 2, settings: 2 });

    await createPrompt(ownerId, "Uno más");

    expect(await rowCounts()).toEqual({ projects: 10, texts: 10, analyses: 1, decisions: 1, settings: 1 });
    expect(await repository.findProjectById(oldest.project.id)).toBeNull();
    expect(await analyses.findLatestByProject(kept.project.id)).toEqual(kept.analysis);
  });

  it("NEXO-PROMPT-614: si había más de 10, al crear quedan los 10 más recientes", async () => {
    const ownerId = await createOwner();
    // Estado anterior al límite: 13 prompts, el último creado es el más reciente.
    for (let index = 1; index <= 13; index++) {
      const at = new Date(Date.UTC(2026, 11, index));
      await prisma.promptProject.create({
        data: {
          ownerId, name: `P${index}`, baseText: "b", createdAt: at, updatedAt: at,
          versions: { create: [{ number: 1, content: "vieja", source: "MANUAL" }, { number: 2, content: "última", source: "GUIDED" }] },
        },
      });
    }
    expect((await repository.listRecentProjects(ownerId, MAX_SAVED_PROMPTS)).map((project) => project.name)).toEqual(["P13", "P12", "P11", "P10", "P9", "P8", "P7", "P6", "P5", "P4"]);
    expect(await prisma.promptProject.count()).toBe(13); // Leer no borra.

    await createPrompt(ownerId, "Nuevo");
    expect((await repository.listRecentProjects(ownerId, 50)).map((project) => project.name)).toEqual(["Nuevo", "P13", "P12", "P11", "P10", "P9", "P8", "P7", "P6", "P5"]);
    expect(await prisma.promptVersion.count()).toBe(9 * 2 + 1);
  });

  it("NEXO-PROMPT-614: si crear falla no se crea ni se borra nada", async () => {
    const ownerId = await createOwner();
    for (let index = 0; index < MAX_SAVED_PROMPTS; index++) await createPrompt(ownerId, `Prompt ${index}`);
    const before = await repository.listRecentProjects(ownerId, 50);

    // El propietario no existe: falla al crear.
    await expect(createPrompt(randomUUID(), "Huérfano")).rejects.toThrow();
    // Un disparador hace fallar el borrado, cuando el prompt nuevo ya está escrito.
    await prisma.$executeRawUnsafe("CREATE FUNCTION fail_delete() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'fallo provocado'; END $$ LANGUAGE plpgsql");
    await prisma.$executeRawUnsafe("CREATE TRIGGER fail_delete BEFORE DELETE ON prompt_projects FOR EACH ROW EXECUTE FUNCTION fail_delete()");
    try {
      await expect(createPrompt(ownerId, "Uno más")).rejects.toThrow();
    } finally {
      await prisma.$executeRawUnsafe("DROP TRIGGER fail_delete ON prompt_projects");
      await prisma.$executeRawUnsafe("DROP FUNCTION fail_delete()");
    }
    expect(await repository.listRecentProjects(ownerId, 50)).toEqual(before);
    expect(await prisma.promptVersion.count()).toBe(MAX_SAVED_PROMPTS);
  });
});

describe("NEXO-PROMPT-615: muchas peticiones a la vez sobre PostgreSQL", { timeout: 60_000 }, () => {
  it("20 creaciones simultáneas dejan 10 prompts completos", async () => {
    const ownerId = await createOwner();
    const created = await Promise.all(Array.from({ length: 20 }, (_, index) => createPrompt(ownerId, `Prompt ${index}`)));

    expect(await rowCounts()).toMatchObject({ projects: 10, texts: 10 });
    const createdIds = new Set(created.map(({ project }) => project.id));
    for (const project of await repository.listRecentProjects(ownerId, 50)) {
      expect(createdIds.has(project.id)).toBe(true);
      expect((await repository.findCurrentText(project.id))?.content).toBe(project.baseText);
    }
  });

  it("guardados, análisis, decisiones y creaciones mezclados no se bloquean ni dejan datos a medias", async () => {
    const ownerId = await createOwner();
    const prompts = [];
    for (let index = 0; index < MAX_SAVED_PROMPTS; index++) prompts.push(await createFullPrompt(ownerId, `Prompt ${index}`));

    const work: Promise<unknown>[] = [];
    for (let round = 0; round < 6; round++) {
      work.push(createPrompt(ownerId, `Nuevo ${round}`));
      for (const { project, analysis } of prompts) {
        work.push(repository.saveCurrentText({ projectId: project.id, content: `Texto ${round} de ${project.id}`, source: "manual" }, 1));
        work.push(repository.recordActivity(project.id));
        work.push(repository.renameProject(project.id, `Título ${round}`));
        work.push(drafts.saveDecision(analysis, { sectionKey: "role", state: "omitted", selectedOptions: [], customText: null, editedText: null }));
      }
    }
    const results = await Promise.allSettled(work);

    // Solo se admiten los rechazos previstos: conflicto, prompt ya borrado o decisión de un análisis borrado.
    for (const result of results) {
      if (result.status === "fulfilled") continue;
      const expected = [PromptTextConflictError, PromptProjectNotFoundError, ValidationError].some((type) => result.reason instanceof type)
        || (result.reason as { code?: string }).code === "P2003";
      expect(expected, String(result.reason)).toBe(true);
    }
    expect(results.filter((result) => result.status === "fulfilled").length).toBeGreaterThan(MAX_SAVED_PROMPTS);

    const survivors = await repository.listRecentProjects(ownerId, 50);
    expect(survivors).toHaveLength(MAX_SAVED_PROMPTS);
    expect(await prisma.promptVersion.count()).toBe(MAX_SAVED_PROMPTS);
    const ids = survivors.map((project) => project.id);
    expect(await prisma.promptAnalysis.count({ where: { projectId: { notIn: ids } } })).toBe(0);
    for (const project of survivors) {
      const text = await repository.findCurrentText(project.id);
      expect(text?.revision === 1 ? text.content === project.baseText : text?.content.endsWith(project.id)).toBe(true);
      expect(text!.revision).toBeLessThanOrEqual(2);
    }
  });

  it("de 30 guardados sobre el mismo estado gana uno y su texto queda completo", async () => {
    const { project } = await createPrompt(await createOwner(), "Base");
    const texts = Array.from({ length: 30 }, (_, index) => `${index}:`.padEnd(20_000, String(index % 10)));
    const results = await Promise.allSettled(texts.map((content) => repository.saveCurrentText({ projectId: project.id, content, source: "manual" }, 1)));

    const winners = results.flatMap((result, index) => (result.status === "fulfilled" ? [texts[index]] : []));
    expect(winners).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected" && result.reason instanceof PromptTextConflictError)).toHaveLength(29);
    expect(await repository.findCurrentText(project.id)).toMatchObject({ content: winners[0], revision: 2 });
  });

  it("un análisis que termina cuando su prompt ya se borró no deja nada", async () => {
    const ownerId = await createOwner();
    const { project, text } = await createPrompt(ownerId, "Se borrará");
    for (let index = 0; index < MAX_SAVED_PROMPTS; index++) await createPrompt(ownerId, `Prompt ${index}`);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(analyses.save({
      projectId: project.id, sourceTextId: text.id, sourceRevision: 1, providerType: "anthropic", model: "m",
      ...parsePromptAnalysisResult(validAnalysisPayload()),
    })).rejects.toBeInstanceOf(PromptProjectNotFoundError);
    log.mockRestore();
    expect(await prisma.promptAnalysis.count()).toBe(0);
  });
});
