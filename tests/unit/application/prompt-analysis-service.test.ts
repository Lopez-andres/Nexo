import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { PromptAnalysisService } from "@/application/prompt-analysis-service";
import { PromptProjectService } from "@/application/prompt-project-service";
import { PromptProjectNotFoundError } from "@/domain/errors";
import { PromptAnalyzerError, type PromptAnalyzer } from "@/domain/ports/prompt-analyzer";
import { InvalidPromptAnalysisError } from "@/domain/prompt-analysis";
import { InMemoryPromptAnalysisRepository } from "@/infrastructure/persistence/in-memory-prompt-analysis-repository";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

import { validAnalysisPayload, validAnalyzerPayload } from "../../support/analysis-fixtures";
import { describePromptAnalysisRepositoryContract } from "../../support/prompt-analysis-repository.contract";

describePromptAnalysisRepositoryContract("en memoria", async () => ({
  repository: new InMemoryPromptAnalysisRepository(),
  projectId: randomUUID(),
  textId: randomUUID(),
}));

describe("PromptAnalysisService (SPEC-AI-001)", () => {
  let projects: PromptProjectService;
  let analyses: InMemoryPromptAnalysisRepository;
  let analyze: ReturnType<typeof vi.fn<PromptAnalyzer["analyze"]>>;
  let service: PromptAnalysisService;
  let projectId: string;
  const ownerId = randomUUID();

  beforeEach(async () => {
    const projectRepository = new InMemoryPromptProjectRepository();
    projects = new PromptProjectService(projectRepository);
    analyses = new InMemoryPromptAnalysisRepository();
    analyze = vi.fn<PromptAnalyzer["analyze"]>(async () => ({
      providerType: "anthropic",
      model: "modelo-de-prueba",
      payload: validAnalyzerPayload(),
    }));
    service = new PromptAnalysisService(projectRepository, analyses, () => ({ analyze }));
    projectId = (await projects.createProject({ ownerId, baseText: "Resume el artículo." })).project.id;
  });

  it("NEXO-AI-001 y 002: analiza el texto vigente mediante el puerto y persiste el resultado", async () => {
    const text = await projects.saveText({ projectId, content: "Resume el artículo en tres viñetas.", source: "manual" }, 1);

    const { analysis } = await service.analyze(projectId);

    expect(analyze).toHaveBeenCalledExactlyOnceWith({ promptText: "Resume el artículo en tres viñetas." });
    expect(analysis).toMatchObject({
      projectId,
      sourceTextId: text.id,
      sourceRevision: 2,
      providerType: "anthropic",
      model: "modelo-de-prueba",
      language: "es",
    });
    expect(analysis.sections).toHaveLength(7);
    expect(await service.getLatestAnalysis(projectId)).toEqual(analysis);
  });

  it("NEXO-PROMPT-707: la IA no recibe la línea del límite de palabras", async () => {
    const line = "Límite de palabras en la respuesta: 200.";
    await projects.saveText({ projectId, content: `Resume el artículo.\n\n${line}`, source: "manual" }, 1);
    expect((await service.analyze(projectId)).analysis.sourceRevision).toBe(2);
    expect(analyze).toHaveBeenLastCalledWith({ promptText: "Resume el artículo." });
    // Si no hay nada más, se analiza tal cual en lugar de enviar un texto vacío.
    await projects.saveText({ projectId, content: line, source: "manual" }, 2);
    await service.analyze(projectId);
    expect(analyze).toHaveBeenLastCalledWith({ promptText: line });
  });

  it("NEXO-PROMPT-706: mover el límite mientras la IA analiza no deja atrás el análisis; cambiar el texto, sí", async () => {
    const during = (content: string, revision: number) => analyze.mockImplementationOnce(async () => {
      await projects.saveText({ projectId, content, source: "manual" }, revision);
      return { providerType: "anthropic", model: "m", payload: validAnalyzerPayload() };
    });
    during("Resume el artículo.\n\nLímite de palabras en la respuesta: 200.", 1);
    expect((await service.analyze(projectId)).analysis.sourceRevision).toBe(2);
    during("Otro texto.", 2);
    expect((await service.analyze(projectId)).analysis.sourceRevision).toBe(2);
  });

  it("NEXO-AI-005: conserva como faltantes o ambiguas las secciones que el modelo no pudo determinar", async () => {
    const { analysis } = await service.analyze(projectId);
    const pending = analysis.sections.filter((s) => s.status !== "complete");

    expect(pending.map((s) => s.key)).toEqual(["role", "audience", "context", "examples"]);
    for (const section of pending) expect(section.question).toEqual(expect.any(String));
    expect(analysis.sections.find((s) => s.key === "role")?.text).toBeNull();
  });

  it("NEXO-PROMPT-608: el prompt recibe el título del análisis y pasa al principio del historial", async () => {
    await projects.createProject({ ownerId, baseText: "Otro prompt" });
    expect((await service.analyze(projectId)).title).toBe("Resumen de un artículo");
    expect((await projects.listRecentProjects(ownerId)).map((project) => project.name)).toEqual(["Resumen de un artículo", "Otro prompt"]);
  });

  it.each([["ausente", null], ["inválido", "Prompt para resumir"], ["que copia el comienzo", "Resume el artículo"]])(
    "NEXO-PROMPT-609: con un título %s el análisis vale y se conserva el que había", async (_label, title) => {
      analyze.mockResolvedValueOnce({ providerType: "anthropic", model: "m", payload: validAnalyzerPayload(title) });
      expect(await service.analyze(projectId)).toMatchObject({ title: "Resume el artículo.", analysis: { sections: { length: 7 } } });
      expect((await projects.getProject(projectId)).project.name).toBe("Resume el artículo.");
    });

  it("NEXO-AI-006: un esquema incorrecto no se persiste y el proyecto queda intacto", async () => {
    const payload = { title: "Resumen de un artículo", ...validAnalysisPayload() };
    payload.sections.pop();
    analyze.mockResolvedValueOnce({ providerType: "anthropic", model: "m", payload });

    await expect(service.analyze(projectId)).rejects.toBeInstanceOf(InvalidPromptAnalysisError);

    expect(await service.getLatestAnalysis(projectId)).toBeNull();
    expect(await projects.getProject(projectId)).toMatchObject({ project: { name: "Resume el artículo." }, text: { revision: 1 } });
  });

  it("NEXO-AI-007: si el proveedor falla no se persiste nada y el error se propaga normalizado", async () => {
    analyze.mockRejectedValueOnce(new PromptAnalyzerError("unavailable", "no disponible"));
    await expect(service.analyze(projectId)).rejects.toMatchObject({ kind: "unavailable" });
    expect(await service.getLatestAnalysis(projectId)).toBeNull();
  });

  it("NEXO-AI-007: la falta de configuración aparece al analizar, no al leer análisis guardados", async () => {
    const unconfigured = new PromptAnalysisService(new InMemoryPromptProjectRepository(), analyses, () => {
      throw new PromptAnalyzerError("configuration", "Falta ANTHROPIC_API_KEY");
    });
    expect(await unconfigured.getLatestAnalysis(projectId)).toBeNull();
  });

  it("no llama al proveedor si el prompt no existe", async () => {
    await expect(service.analyze(randomUUID())).rejects.toBeInstanceOf(PromptProjectNotFoundError);
    expect(analyze).not.toHaveBeenCalled();
  });
});
