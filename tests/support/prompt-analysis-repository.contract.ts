import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import type { PromptAnalysisRepository } from "@/domain/ports/prompt-analysis-repository";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";

import { validAnalysisPayload } from "./analysis-fixtures";

export interface AnalysisRepositoryFixture {
  readonly repository: PromptAnalysisRepository;
  /** Proyecto existente con dos versiones existentes. */
  readonly projectId: string;
  readonly versionIds: readonly [string, string];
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

    const newAnalysis = (sourceVersionId: string, model = "modelo-de-prueba") => ({
      projectId: fx.projectId,
      sourceVersionId,
      providerType: "anthropic" as const,
      model,
      ...parsePromptAnalysisResult(validAnalysisPayload()),
    });

    it("NEXO-AI-002: guarda el análisis asociado al proyecto y a la versión exacta, con metadatos", async () => {
      const saved = await fx.repository.save(newAnalysis(fx.versionIds[0]));

      expect(saved.id).toEqual(expect.any(String));
      expect(saved.createdAt).toBeInstanceOf(Date);
      expect(saved).toMatchObject({
        projectId: fx.projectId,
        sourceVersionId: fx.versionIds[0],
        providerType: "anthropic",
        model: "modelo-de-prueba",
        language: "es",
      });
      expect(saved.sections).toEqual(parsePromptAnalysisResult(validAnalysisPayload()).sections);
    });

    it("NEXO-AI-009: recupera el último análisis del proyecto con sus siete secciones intactas", async () => {
      await fx.repository.save(newAnalysis(fx.versionIds[0], "modelo-a"));
      await new Promise((resolve) => setTimeout(resolve, 5));
      const latest = await fx.repository.save(newAnalysis(fx.versionIds[1], "modelo-b"));

      const found = await fx.repository.findLatestByProject(fx.projectId);
      expect(found).toEqual(latest);
      expect(found?.sourceVersionId).toBe(fx.versionIds[1]);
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
