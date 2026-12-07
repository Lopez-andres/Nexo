import type { NewPromptAnalysis, PromptAnalysis } from "../prompt-analysis";
import type { PromptProjectId } from "../prompt-project";

/**
 * Persistencia de análisis. Solo se guardan resultados ya validados; un
 * análisis queda asociado al proyecto y a la versión exacta que se analizó.
 * Contrato verificado por `tests/support/prompt-analysis-repository.contract.ts`.
 */
export interface PromptAnalysisRepository {
  save(input: NewPromptAnalysis): Promise<PromptAnalysis>;
  /** Último análisis del proyecto (el más reciente), o `null`. */
  findLatestByProject(projectId: PromptProjectId): Promise<PromptAnalysis | null>;
}
