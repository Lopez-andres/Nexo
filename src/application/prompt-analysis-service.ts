import { DomainError, PromptProjectNotFoundError } from "@/domain/errors";
import type { PromptAnalysisRepository } from "@/domain/ports/prompt-analysis-repository";
import type { PromptAnalyzer } from "@/domain/ports/prompt-analyzer";
import type { PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import { parsePromptAnalysisResult, type PromptAnalysis } from "@/domain/prompt-analysis";
import type { PromptProjectId } from "@/domain/prompt-project";

export class NoActiveVersionError extends DomainError {
  constructor(readonly projectId: string) {
    super("no_active_version", "El proyecto no tiene una versión que analizar.");
  }
}

/**
 * Caso de uso «Analizar prompt» (SPEC-AI-001). Usa solo puertos: el
 * analizador se obtiene de una fábrica para que la falta de configuración
 * aparezca al analizar y no al abrir el proyecto.
 */
export class PromptAnalysisService {
  constructor(
    private readonly projects: PromptProjectRepository,
    private readonly analyses: PromptAnalysisRepository,
    private readonly analyzerFactory: () => PromptAnalyzer,
  ) {}

  /**
   * Analiza la versión activa (la más reciente) y persiste el resultado solo
   * si cumple el contrato. Si algo falla, no se guarda nada.
   */
  async analyzeActiveVersion(projectId: PromptProjectId): Promise<PromptAnalysis> {
    const project = await this.projects.findProjectById(projectId);
    if (!project) throw new PromptProjectNotFoundError(projectId);

    const active = (await this.projects.listVersions(projectId)).at(-1);
    if (!active) throw new NoActiveVersionError(projectId);

    const analyzer = this.analyzerFactory();
    const output = await analyzer.analyze({ promptText: active.content });
    const result = parsePromptAnalysisResult(output.payload);

    return this.analyses.save({
      projectId,
      sourceVersionId: active.id,
      providerType: output.providerType,
      model: output.model,
      ...result,
    });
  }

  getLatestAnalysis(projectId: PromptProjectId): Promise<PromptAnalysis | null> {
    return this.analyses.findLatestByProject(projectId);
  }
}
