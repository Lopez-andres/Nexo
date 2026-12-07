import { describe, expect, it, vi } from "vitest";
import { PromptDraftService } from "@/application/prompt-draft-service";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";
import { InMemoryPromptAnalysisRepository } from "@/infrastructure/persistence/in-memory-prompt-analysis-repository";
import { InMemoryPromptDraftRepository } from "@/infrastructure/persistence/in-memory-prompt-draft-repository";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";
import { validAnalysisPayload } from "../../support/analysis-fixtures";

async function setup() {
  const projects = new InMemoryPromptProjectRepository();
  const analyses = new InMemoryPromptAnalysisRepository();
  const drafts = new InMemoryPromptDraftRepository();
  const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "P", baseText: "base" });
  const analysis = await analyses.save({ projectId: project.id, sourceVersionId: initialVersion.id, providerType: "anthropic", model: "fixture", ...parsePromptAnalysisResult(validAnalysisPayload()) });
  return { projects, drafts, analysis, project, service: new PromptDraftService(projects, analyses, drafts) };
}

describe("draft service", () => {
  it("NEXO-PROMPT-301, 305, 308, 315: saves, previews and creates one version", async () => {
    const { service, project, analysis, projects } = await setup();
    for (const section of analysis.sections) await service.saveDecision(project.id, analysis.id, { sectionKey: section.key, state: section.key === "task" ? "confirmed" : "omitted", selectedOptions: [], customText: null, editedText: null });
    const preview = await service.preview(project.id, analysis.id);
    const results = await Promise.allSettled([service.generateDraft(project.id, 1), service.generateDraft(project.id, 1)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await projects.listVersions(project.id))[1]).toMatchObject({ content: preview.markdown, source: "guided" });
    expect((await projects.listVersions(project.id))[0]?.content).toBe("base");
  });
  it("NEXO-PROMPT-313: rejects stale analysis", async () => {
    const { service, project, projects } = await setup();
    await projects.appendVersion({ projectId: project.id, content: "new", source: "manual" });
    expect((await service.getWorkspace(project.id))?.stale).toBe(true);
    await expect(service.generateDraft(project.id, 2)).rejects.toThrow();
  });
  it("NEXO-PROMPT-312: rejects generation when every section is omitted", async () => {
    const { service, project, analysis, projects } = await setup();
    for (const section of analysis.sections) await service.saveDecision(project.id, analysis.id, { sectionKey: section.key, state: "omitted", selectedOptions: [], customText: null, editedText: null });
    await expect(service.generateDraft(project.id, 1)).rejects.toThrow(/Incluya al menos una sección/);
    expect(await projects.listVersions(project.id)).toHaveLength(1);
  });
  it("NEXO-PROMPT-321: rejects invalid settings through the service and preserves decisions", async () => {
    const { service, project, analysis } = await setup();
    await service.saveDecision(project.id, analysis.id, { sectionKey: "task", state: "confirmed", selectedOptions: [], customText: null, editedText: null });
    await expect(service.saveSettings(project.id, analysis.id, { maxWords: 5001, excludeStructured: true })).rejects.toThrow(/entero entre 50 y 5000/);
    expect((await service.getWorkspace(project.id))?.decisions.find((decision) => decision.sectionKey === "task")?.state).toBe("confirmed");
  });
  it("NEXO-PROMPT-316: constructs the service from in-memory ports without environment or analyzer", () => {
    const projects = new InMemoryPromptProjectRepository();
    const analyses = new InMemoryPromptAnalysisRepository();
    const drafts = new InMemoryPromptDraftRepository();
    expect(() => new PromptDraftService(projects, analyses, drafts)).not.toThrow();
  });
  it("NEXO-PROMPT-308: refuses to save if the preview is no longer current", async () => {
    const { service, project, analysis, projects } = await setup();
    for (const section of analysis.sections) await service.saveDecision(project.id, analysis.id, { sectionKey: section.key, state: section.key === "task" ? "confirmed" : "omitted", selectedOptions: [], customText: null, editedText: null });
    const preview = await service.preview(project.id, analysis.id);
    await service.saveSettings(project.id, analysis.id, { maxWords: 1000, excludeStructured: true });
    await expect(service.generateDraft(project.id, 1, preview.markdown)).rejects.toThrow(/vista previa/);
    expect(await projects.listVersions(project.id)).toHaveLength(1);
  });
  it("NEXO-PROMPT-314: a failed version write preserves decisions", async () => {
    const { service, project, analysis, projects } = await setup();
    for (const section of analysis.sections) await service.saveDecision(project.id, analysis.id, { sectionKey: section.key, state: section.key === "task" ? "confirmed" : "omitted", selectedOptions: [], customText: null, editedText: null });
    vi.spyOn(projects, "appendVersionAfter").mockRejectedValue(new Error("failure"));
    await expect(service.generateDraft(project.id, 1)).rejects.toThrow();
    expect((await service.getWorkspace(project.id))?.decisions.filter((d) => d.state !== "pending")).toHaveLength(7);
    expect(await projects.listVersions(project.id)).toHaveLength(1);
  });
});
