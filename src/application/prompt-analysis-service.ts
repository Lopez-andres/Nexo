import { PromptProjectNotFoundError } from "@/domain/errors";
import type { PromptAnalysisRepository } from "@/domain/ports/prompt-analysis-repository";
import type { PromptAnalyzer } from "@/domain/ports/prompt-analyzer";
import type { PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import { parseAnalyzerOutput, type PromptAnalysis } from "@/domain/prompt-analysis";
import type { PromptProjectId } from "@/domain/prompt-project";
import { parsePromptTitle } from "@/domain/prompt-title";
import { withoutWordLimit } from "@/domain/response-word-limit";

export interface AnalyzedPrompt {
  readonly analysis: PromptAnalysis;
  /** Título vigente después del análisis. */
  readonly title: string;
}

/**
 * Caso de uso «Analizar prompt» (SPEC-AI-001). Usa solo puertos: el
 * analizador se obtiene de una fábrica para que la falta de configuración
 * aparezca al analizar y no al abrir el prompt.
 */
export class PromptAnalysisService {
  constructor(
    private readonly projects: PromptProjectRepository,
    private readonly analyses: PromptAnalysisRepository,
    private readonly analyzerFactory: () => PromptAnalyzer,
  ) {}

  /**
   * Analiza el texto vigente y guarda el resultado solo si cumple el contrato;
   * si algo falla, no se guarda nada. Un título ausente o inválido no invalida
   * el análisis: se conserva el que había (NEXO-PROMPT-608 y 609).
   */
  async analyze(projectId: PromptProjectId): Promise<AnalyzedPrompt> {
    const project = await this.projects.findProjectById(projectId);
    const text = project && await this.projects.findCurrentText(projectId);
    if (!project || !text) throw new PromptProjectNotFoundError(projectId);

    // El límite de palabras se ajusta aparte: la IA no pregunta por él (NEXO-PROMPT-707).
    const promptText = withoutWordLimit(text.content);
    const analyzer = this.analyzerFactory();
    const output = await analyzer.analyze({ promptText: promptText.trim() ? promptText : text.content });
    const { title: rawTitle, result } = parseAnalyzerOutput(output.payload);

    // El límite de palabras se puede mover mientras la IA analiza: eso no deja atrás el análisis (NEXO-PROMPT-706).
    const current = await this.projects.findCurrentText(projectId);
    const follows = current !== null && withoutWordLimit(current.content) === promptText;

    const analysis = await this.analyses.save({
      projectId,
      sourceTextId: text.id,
      sourceRevision: follows ? current.revision : text.revision,
      providerType: output.providerType,
      model: output.model,
      ...result,
    });
    await this.projects.recordActivity(projectId);
    const title = parsePromptTitle(rawTitle, text.content);
    if (title) await this.projects.renameProject(projectId, title);
    return { analysis, title: title ?? project.name };
  }

  async getLatestAnalysis(projectId: PromptProjectId): Promise<PromptAnalysis | null> {
    return await this.projects.findProjectById(projectId) ? this.analyses.findLatestByProject(projectId) : null;
  }
}
