import { PromptProjectNotFoundError, PromptVersionConflictError } from "@/domain/errors";
import { AiOutputLimitError, type AiProvider } from "@/domain/ports/ai-provider";
import type { PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import {
  parsePromptDiagnosis, parsePromptProposal, parsePromptTechniques, parsePromptVariants,
  parseProviderJson, type PromptFinding, type PromptProposal, type PromptTechnique, type PromptVariant,
} from "@/domain/prompt-improvement";
import { removeSectionsMissingFromDraft } from "@/domain/prompt-draft";
import type { PromptProjectId } from "@/domain/prompt-project";

const JSON_RULES = "Devuelve únicamente JSON válido conforme al formato solicitado. No incluyas razonamiento privado ni texto fuera del JSON.";
const DIAGNOSIS_INSTRUCTIONS = `${JSON_RULES} Formato: {\"findings\":[{\"severity\":\"high|medium|low\",\"evidence\":\"fragmento literal\",\"issue\":\"problema\",\"suggestion\":\"mejora concreta\"}]}. Usa evidencia literal del prompt y no incluyas puntaje.`;
const TECHNIQUE_INSTRUCTIONS = `${JSON_RULES} Formato: {\"techniques\":[{\"id\":\"id-estable\",\"name\":\"nombre\",\"purpose\":\"propósito\",\"instruction\":\"cambio concreto\"}]}. Devuelve como máximo cuatro técnicas aplicables.`;
const VARIANT_INSTRUCTIONS = `${JSON_RULES} Formato: {\"variants\":[{\"id\":\"id\",\"approach\":\"enfoque\",\"content\":\"prompt completo\"}]}. Devuelve entre dos y cinco variantes completas con enfoques distintos.`;
const PROPOSAL_INSTRUCTIONS = `${JSON_RULES} Formato: {\"content\":\"prompt completo\",\"changeSummary\":\"resumen breve\"}. Conserva el objetivo y los hechos del prompt; no inventes datos ni solicites razonamiento privado.`;
const REWRITE_INSTRUCTIONS = `${JSON_RULES} Formato: {\"content\":\"prompt completo\",\"changeSummary\":\"resumen breve\"}.
Eres experto en prompt engineering. En "source" recibes un borrador ordenado en secciones (Rol, Tarea, Audiencia, Contexto, Tono, Formato, Ejemplos), armado con las respuestas de su autor. En "parameters.original" está el prompt que el autor escribió al principio. Reescribe el borrador como un prompt completo, claro y robusto, listo para pegar en un asistente de IA:
- Conserva el idioma del borrador, el objetivo y todos los hechos, enlaces, nombres y restricciones. No inventes datos: si falta algo imprescindible, escribe un marcador [DATO: qué falta].
- Desarrolla cada sección con instrucciones concretas y accionables. Explica el porqué cuando ayude a que el asistente decida mejor.
- Si algo está en la sección equivocada (por ejemplo, una petición dentro de Ejemplos), muévelo a donde corresponde.
- Usa encabezados Markdown "## " con los nombres de sección del borrador. Una sección que no está en el borrador fue omitida por el autor: no la añadas ni escribas su contenido dentro de otra. Puedes añadir "## Pasos" o "## Criterios de calidad" si aportan.
- Conserva cualquier límite de extensión de la respuesta que tenga el borrador.
- No escribas nada fuera del prompt. En "changeSummary" resume en una o dos frases qué desarrollaste o reorganizaste.`;
const REWRITE_MIN_OUTPUT_TOKENS = 8000;
const APPLY_TECHNIQUES_INSTRUCTIONS = `${PROPOSAL_INSTRUCTIONS} Aplica juntas, en una sola reescritura, todas las técnicas seleccionadas. Combina sus instrucciones sin producir una versión por técnica.`;

const str = { type: "string" } as const;
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const arrayOf = (key: string, item: Record<string, unknown>) => obj({ [key]: { type: "array", items: item } });

/** Esquemas de salida estructurada. Los límites de cantidad y longitud los valida el dominio. */
export const IMPROVEMENT_SCHEMAS = {
  findings: arrayOf("findings", obj({ severity: { type: "string", enum: ["high", "medium", "low"] }, evidence: str, issue: str, suggestion: str })),
  techniques: arrayOf("techniques", obj({ id: str, name: str, purpose: str, instruction: str })),
  variants: arrayOf("variants", obj({ id: str, approach: str, content: str })),
  proposal: obj({ content: str, changeSummary: str }),
} as const;

type OutputKey = keyof typeof IMPROVEMENT_SCHEMAS;

/** Tope que admite el proveedor sin streaming. */
export const MAX_IMPROVEMENT_OUTPUT_TOKENS = 20_000;
const MIN_OUTPUT_TOKENS = 4000;

/**
 * Estimación conservadora de tokens de salida: ~3 caracteres por token en
 * español, más margen para el JSON. Las variantes repiten el prompt completo.
 */
export function estimateOutputTokens(outputKey: OutputKey, sourceLength: number, copies = 1): number {
  const perCopy = Math.ceil(sourceLength / 3);
  const estimate = outputKey === "findings" || outputKey === "techniques"
    ? MIN_OUTPUT_TOKENS
    : outputKey === "variants"
      ? copies * Math.ceil(perCopy * 1.3 + 150) + 500
      : Math.ceil(perCopy * 1.5) + 1000;
  return Math.max(MIN_OUTPUT_TOKENS, estimate);
}

export interface ImprovementResult<T> {
  readonly sourceVersionNumber: number;
  readonly data: T;
}

export class PromptImprovementService {
  constructor(private readonly projects: PromptProjectRepository, private readonly providerFactory: () => AiProvider) {}

  diagnose(projectId: PromptProjectId): Promise<ImprovementResult<PromptFinding[]>> {
    return this.run(projectId, DIAGNOSIS_INSTRUCTIONS, "findings", (payload, source) => parsePromptDiagnosis(payload, source));
  }

  recommendTechniques(projectId: PromptProjectId): Promise<ImprovementResult<PromptTechnique[]>> {
    return this.run(projectId, TECHNIQUE_INSTRUCTIONS, "techniques", parsePromptTechniques);
  }

  applyTechniques(projectId: PromptProjectId, techniques: readonly PromptTechnique[]): Promise<ImprovementResult<PromptProposal>> {
    if (!Array.isArray(techniques) || techniques.length < 1 || techniques.length > 4) throw new Error("invalid_technique_selection");
    const selectedTechniques = parsePromptTechniques({ techniques });
    return this.run(projectId, APPLY_TECHNIQUES_INSTRUCTIONS, "proposal", parsePromptProposal, { techniques: selectedTechniques });
  }

  generateVariants(projectId: PromptProjectId, count: number): Promise<ImprovementResult<PromptVariant[]>> {
    if (!Number.isInteger(count) || count < 2 || count > 5) throw new Error("invalid_variant_count");
    return this.run(projectId, `${VARIANT_INSTRUCTIONS} Devuelve exactamente ${count} variantes.`, "variants", parsePromptVariants, {}, count);
  }

  adjust(projectId: PromptProjectId, instruction: string): Promise<ImprovementResult<PromptProposal>> {
    if (typeof instruction !== "string" || instruction.trim().length < 1 || instruction.length > 2000) throw new Error("invalid_adjustment");
    return this.run(projectId, PROPOSAL_INSTRUCTIONS, "proposal", parsePromptProposal, { adjustment: instruction.trim() });
  }

  /**
   * Reescribe con IA el borrador armado con las secciones (SPEC-UI-001). No
   * guarda nada: la versión se guarda con `confirm`.
   */
  async rewriteDraft(projectId: PromptProjectId, draft: string): Promise<ImprovementResult<PromptProposal>> {
    if (typeof draft !== "string" || !draft.trim() || draft.length > 60_000) throw new Error("invalid_draft");
    const result = await this.run(projectId, REWRITE_INSTRUCTIONS, "proposal", parsePromptProposal, {}, 1, draft);
    return { ...result, data: { ...result.data, content: removeSectionsMissingFromDraft(result.data.content, draft) } };
  }

  async confirm(projectId: PromptProjectId, expectedVersionNumber: number, content: string): Promise<number> {
    if (!Number.isInteger(expectedVersionNumber) || expectedVersionNumber < 1 || typeof content !== "string" || !content.trim() || content.length > 60_000) {
      throw new Error("invalid_confirmation");
    }
    const project = await this.projects.findProjectById(projectId);
    if (!project) throw new PromptProjectNotFoundError(projectId);
    const active = (await this.projects.listVersions(projectId)).at(-1);
    if (!active) throw new PromptVersionConflictError();
    if (active.number !== expectedVersionNumber) throw new PromptVersionConflictError();
    const saved = await this.projects.appendVersionAfter({ projectId, content, source: "guided" }, expectedVersionNumber);
    return saved.number;
  }

  private async run<T>(
    projectId: PromptProjectId,
    instructions: string,
    outputKey: OutputKey,
    parse: (payload: unknown, source: string) => T,
    parameters: Readonly<Record<string, unknown>> = {},
    copies = 1,
    /** Texto que se trabaja en lugar de la versión activa (la reescritura del borrador). */
    sourceOverride?: string,
  ): Promise<ImprovementResult<T>> {
    const project = await this.projects.findProjectById(projectId);
    if (!project) throw new PromptProjectNotFoundError(projectId);
    const active = (await this.projects.listVersions(projectId)).at(-1);
    if (!active) throw new PromptVersionConflictError();
    const provider = this.providerFactory();
    const source = sourceOverride ?? active.content;
    const inputParameters = sourceOverride === undefined ? parameters : { ...parameters, original: active.content };
    // Reescribir un borrador lo desarrolla: necesita más margen que su longitud.
    const maxOutputTokens = sourceOverride === undefined
      ? estimateOutputTokens(outputKey, source.length, copies)
      : Math.max(REWRITE_MIN_OUTPUT_TOKENS, Math.ceil(source.length) + 1000);
    // Si no cabe, se avisa antes de gastar una llamada que terminaría truncada.
    if (maxOutputTokens > MAX_IMPROVEMENT_OUTPUT_TOKENS) throw new AiOutputLimitError(provider.type);
    const result = await provider.generateText({
      instructions,
      input: JSON.stringify({ source, parameters: inputParameters, output: outputKey }),
      responseSchema: IMPROVEMENT_SCHEMAS[outputKey],
      maxOutputTokens,
    });
    return { sourceVersionNumber: active.number, data: parse(parseProviderJson(result.text), source) };
  }
}
