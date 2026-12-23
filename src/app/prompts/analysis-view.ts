import type { PromptAnalysis, PromptSectionKey, PromptSectionStatus } from "@/domain/prompt-analysis";

export interface SectionView {
  readonly key: PromptSectionKey;
  readonly status: PromptSectionStatus;
  readonly text: string | null;
  readonly question: string | null;
  readonly options: readonly string[];
}

/** Lo que la pantalla necesita de un análisis; viaja del servidor al navegador. */
export interface AnalysisView {
  readonly id: string;
  /** Revisión del texto que leyó el análisis. */
  readonly sourceRevision: number;
  readonly createdAt: number;
  readonly language: string;
  readonly sections: readonly SectionView[];
}

export function toAnalysisView(analysis: PromptAnalysis): AnalysisView {
  return {
    id: analysis.id,
    sourceRevision: analysis.sourceRevision,
    createdAt: analysis.createdAt.getTime(),
    language: analysis.language,
    sections: analysis.sections.map(({ key, status, text, question, options }) => ({ key, status, text, question, options })),
  };
}
