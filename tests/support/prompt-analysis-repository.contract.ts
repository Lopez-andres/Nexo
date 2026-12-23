import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import type { PromptAnalysisRepository } from "@/domain/ports/prompt-analysis-repository";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";

import { validAnalysisPayload } from "./analysis-fixtures";

export interface AnalysisRepositoryFixture {
  readonly repository: PromptAnalysisRepository;
  /** Prompt existente y su texto vigente. */
  readonly projectId: string;
  readonly textId: string;
}

/** Contrato del puerto PromptAnalysisRepository para todas sus implementaciones. */
export function describePromptAnalysisRepositoryContract(
  label: string,
  setup: () => Promise<AnalysisRepositoryFixture>,
): void {
  describe(`Contrato PromptAnalysisRepository: ${label}`, () => {
    let fx: AnalysisRepositoryFixture;
    beforeEach(async () => {
      fx = await setup();
    });

    const newAnalysis = (sourceRevision: number, model = "modelo-de-prueba") => ({
      projectId: fx.projectId,
      sourceTextId: fx.textId,
      sourceRevision,
      providerType: "anthropic" as const,
      model,
      ...parsePromptAnalysisResult(validAnalysisPayload()),
    });

    it("NEXO-AI-002: guarda el análisis asociado al prompt y a la revisión exacta del texto, con metadatos", async () => {
      const saved = await fx.repository.save(newAnalysis(3));

      expect(saved.id).toEqual(expect.any(String));
      expect(saved.createdAt).toBeInstanceOf(Date);
      expect(saved).toMatchObject({
        projectId: fx.projectId,
        sourceTextId: fx.textId,
        sourceRevision: 3,
        providerType: "anthropic",
        model: "modelo-de-prueba",
        language: "es",
      });
      expect(saved.sections).toEqual(parsePromptAnalysisResult(validAnalysisPayload()).sections);
    });

    it("NEXO-AI-009: recupera el último análisis del proyecto con sus siete secciones intactas", async () => {
      await fx.repository.save(newAnalysis(1, "modelo-a"));
      await new Promise((resolve) => setTimeout(resolve, 5));
      const latest = await fx.repository.save(newAnalysis(2, "modelo-b"));

      const found = await fx.repository.findLatestByProject(fx.projectId);
      expect(found).toEqual(latest);
      expect(found?.sourceRevision).toBe(2);
      expect(found?.sections.map((s) => s.key)).toEqual([
        "role", "task", "audience", "context", "tone", "format", "examples",
      ]);
    });

    it("devuelve null si el proyecto no tiene análisis o no existe", async () => {
      expect(await fx.repository.findLatestByProject(fx.projectId)).toBeNull();
      expect(await fx.repository.findLatestByProject(randomUUID())).toBeNull();
      expect(await fx.repository.findLatestByProject("no-es-uuid")).toBeNull();
    });
  });
}
