import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { NoActiveVersionError, PromptAnalysisService } from "@/application/prompt-analysis-service";
import { PromptProjectService } from "@/application/prompt-project-service";
import { PromptProjectNotFoundError } from "@/domain/errors";
import { PromptAnalyzerError, type PromptAnalyzer } from "@/domain/ports/prompt-analyzer";
import { InvalidPromptAnalysisError } from "@/domain/prompt-analysis";
import { InMemoryPromptAnalysisRepository } from "@/infrastructure/persistence/in-memory-prompt-analysis-repository";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

import { validAnalysisPayload } from "../../support/analysis-fixtures";
import { describePromptAnalysisRepositoryContract } from "../../support/prompt-analysis-repository.contract";

describePromptAnalysisRepositoryContract("en memoria", async () => ({
  repository: new InMemoryPromptAnalysisRepository(),
  projectId: randomUUID(),
  versionIds: [randomUUID(), randomUUID()],
}));

describe("PromptAnalysisService (SPEC-AI-001)", () => {
  let projects: PromptProjectService;
  let analyses: InMemoryPromptAnalysisRepository;
  let analyze: ReturnType<typeof vi.fn<PromptAnalyzer["analyze"]>>;
  let service: PromptAnalysisService;
  let projectId: string;

  beforeEach(async () => {
    const projectRepository = new InMemoryPromptProjectRepository();
    projects = new PromptProjectService(projectRepository);
    analyses = new InMemoryPromptAnalysisRepository();
    analyze = vi.fn<PromptAnalyzer["analyze"]>(async () => ({
      providerType: "anthropic",
      model: "modelo-de-prueba",
      payload: validAnalysisPayload(),
    }));
    service = new PromptAnalysisService(projectRepository, analyses, () => ({ analyze }));
    const created = await projects.createProjectWithInitialVersion({
      ownerId: randomUUID(),
      name: "P",
      baseText: "Resume el artículo.",
    });
    projectId = created.project.id;
  });

  it("NEXO-AI-001 y 002: analiza la versión activa mediante el puerto y persiste el resultado", async () => {
    const v2 = await projects.saveNewVersion(projectId, 1, "Resume el artículo en tres viñetas.");

    const analysis = await service.analyzeActiveVersion(projectId);

    expect(analyze).toHaveBeenCalledExactlyOnceWith({ promptText: "Resume el artículo en tres viñetas." });
    expect(analysis).toMatchObject({
      projectId,
      sourceVersionId: v2.id,
      providerType: "anthropic",
      model: "modelo-de-prueba",
      language: "es",
    });
    expect(analysis.sections).toHaveLength(7);
    expect(await service.getLatestAnalysis(projectId)).toEqual(analysis);
  });

  it("NEXO-AI-005: conserva como faltantes o ambiguas las secciones que el modelo no pudo determinar", async () => {
    const analysis = await service.analyzeActiveVersion(projectId);
    const pending = analysis.sections.filter((s) => s.status !== "complete");

    expect(pending.map((s) => s.key)).toEqual(["role", "audience", "context", "examples"]);
    for (const section of pending) expect(section.question).toEqual(expect.any(String));
    expect(analysis.sections.find((s) => s.key === "role")?.text).toBeNull();
  });

  it("NEXO-AI-006: un esquema incorrecto no se persiste y el proyecto queda intacto", async () => {
    const payload = validAnalysisPayload();
    payload.sections.pop();
    analyze.mockResolvedValueOnce({ providerType: "anthropic", model: "m", payload });

    await expect(service.analyzeActiveVersion(projectId)).rejects.toBeInstanceOf(InvalidPromptAnalysisError);

    expect(await service.getLatestAnalysis(projectId)).toBeNull();
    expect((await projects.getWorkspace(projectId)).versions).toHaveLength(1);
  });

  it("NEXO-AI-007: si el proveedor falla no se persiste nada y el error se propaga normalizado", async () => {
    analyze.mockRejectedValueOnce(new PromptAnalyzerError("unavailable", "no disponible"));
    await expect(service.analyzeActiveVersion(projectId)).rejects.toMatchObject({ kind: "unavailable" });
    expect(await service.getLatestAnalysis(projectId)).toBeNull();
  });

  it("NEXO-AI-007: la falta de configuración aparece al analizar, no al leer análisis guardados", async () => {
    const unconfigured = new PromptAnalysisService(new InMemoryPromptProjectRepository(), analyses, () => {
      throw new PromptAnalyzerError("configuration", "Falta ANTHROPIC_API_KEY");
    });
    expect(await unconfigured.getLatestAnalysis(projectId)).toBeNull();
  });

  it("no llama al proveedor si el proyecto no existe o no tiene versión activa", async () => {
    await expect(service.analyzeActiveVersion(randomUUID())).rejects.toBeInstanceOf(PromptProjectNotFoundError);

    const emptyRepository = new InMemoryPromptProjectRepository();
    const empty = await emptyRepository.createProject({ ownerId: randomUUID(), name: "Vacío", baseText: "B" });
    const emptyService = new PromptAnalysisService(emptyRepository, analyses, () => ({ analyze }));
    await expect(emptyService.analyzeActiveVersion(empty.id)).rejects.toBeInstanceOf(NoActiveVersionError);

    expect(analyze).not.toHaveBeenCalled();
  });
});
