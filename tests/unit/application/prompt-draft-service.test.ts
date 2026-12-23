import { describe, expect, it } from "vitest";
import { PromptDraftService } from "@/application/prompt-draft-service";
import { PromptProjectNotFoundError } from "@/domain/errors";
import type { SectionDecision } from "@/domain/prompt-draft";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";
import { InMemoryPromptAnalysisRepository } from "@/infrastructure/persistence/in-memory-prompt-analysis-repository";
import { InMemoryPromptDraftRepository } from "@/infrastructure/persistence/in-memory-prompt-draft-repository";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";
import { validAnalysisPayload } from "../../support/analysis-fixtures";

async function setup() {
  const projects = new InMemoryPromptProjectRepository();
  const analyses = new InMemoryPromptAnalysisRepository();
  const drafts = new InMemoryPromptDraftRepository();
  const { project, text } = await projects.createProject({ ownerId: "owner", name: "P", baseText: "base" });
  const analyze = () => analyses.save({ projectId: project.id, sourceTextId: text.id, sourceRevision: 1, providerType: "anthropic", model: "fixture", ...parsePromptAnalysisResult(validAnalysisPayload()) });
  const analysis = await analyze();
  const service = new PromptDraftService(projects, analyses, drafts);
  const decide = async (state: (key: string) => SectionDecision["state"]) => {
    for (const { key } of analysis.sections) await service.saveDecision(project.id, analysis.id, { sectionKey: key, state: state(key), selectedOptions: [], customText: null, editedText: null });
  };
  return { projects, analysis, project, service, analyze, decide };
}

describe("draft service", () => {
  it("NEXO-PROMPT-301, 305 y 309: arma el borrador con las decisiones y no toca el texto", async () => {
    const { service, project, analysis, projects, decide } = await setup();
    await decide((key) => key === "task" ? "confirmed" : "omitted");
    expect(await service.preview(project.id, analysis.id)).toEqual({ markdown: "## Tarea\n\nResumir el artículo en tres viñetas.\n", warning: false });
    expect(await projects.findCurrentText(project.id)).toMatchObject({ content: "base", revision: 1 });
  });
  it("sin análisis no hay secciones y un prompt inexistente se informa", async () => {
    const { service, projects } = await setup();
    const { project } = await projects.createProject({ ownerId: "owner", name: "Q", baseText: "otro" });
    expect(await service.getWorkspace(project.id)).toBeNull();
    await expect(service.getWorkspace("nada")).rejects.toBeInstanceOf(PromptProjectNotFoundError);
  });
  it("rechaza decisiones sobre un análisis que otra pestaña reemplazó", async () => {
    const { service, project, analysis, analyze, decide } = await setup();
    await analyze();
    await expect(decide(() => "omitted")).rejects.toThrow(/otra pestaña/);
    await expect(service.preview(project.id, analysis.id)).rejects.toThrow(/otra pestaña/);
  });
  it("NEXO-PROMPT-312: no arma un borrador con todas las secciones omitidas o sin decidir", async () => {
    const { service, project, analysis, decide } = await setup();
    await expect(service.preview(project.id, analysis.id)).rejects.toThrow(/Decida todas/);
    await decide(() => "omitted");
    await expect(service.preview(project.id, analysis.id)).rejects.toThrow(/Incluya al menos una sección/);
  });
  it("NEXO-PROMPT-321: rechaza un límite inválido y conserva las decisiones", async () => {
    const { service, project, analysis, decide } = await setup();
    await decide((key) => key === "task" ? "confirmed" : "omitted");
    await expect(service.saveSettings(project.id, analysis.id, { maxWords: 5001, excludeStructured: true })).rejects.toThrow(/entero entre 50 y 5000/);
    await service.saveSettings(project.id, analysis.id, { maxWords: 200, excludeStructured: true });
    const workspace = await service.getWorkspace(project.id);
    expect(workspace?.decisions.find((decision) => decision.sectionKey === "task")?.state).toBe("confirmed");
    expect(workspace?.settings).toEqual({ maxWords: 200, excludeStructured: true });
  });
});
