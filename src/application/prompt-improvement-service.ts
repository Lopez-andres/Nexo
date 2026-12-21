import { PromptProjectNotFoundError, PromptVersionConflictError } from "@/domain/errors";
import { AiOutputLimitError, type AiProvider } from "@/domain/ports/ai-provider";
import type { PromptProjectRepository } from "@/domain/ports/prompt-project-repository";
import {
  parsePromptDiagnosis, parsePromptProposal, parsePromptTechniques, parsePromptVariants,
  parseProviderJson, type PromptFinding, type PromptProposal, type PromptTechnique, type PromptVariant,
} from "@/domain/prompt-improvement";
import type { PromptProjectId } from "@/domain/prompt-project";

const JSON_RULES = "Devuelve únicamente JSON válido conforme al formato solicitado. No incluyas razonamiento privado ni texto fuera del JSON.";
const DIAGNOSIS_INSTRUCTIONS = `${JSON_RULES} Formato: {\"findings\":[{\"severity\":\"high|medium|low\",\"evidence\":\"fragmento literal\",\"issue\":\"problema\",\"suggestion\":\"mejora concreta\"}]}. Usa evidencia literal del prompt y no incluyas puntaje.`;
const TECHNIQUE_INSTRUCTIONS = `${JSON_RULES} Formato: {\"techniques\":[{\"id\":\"id-estable\",\"name\":\"nombre\",\"purpose\":\"propósito\",\"instruction\":\"cambio concreto\"}]}. Devuelve como máximo cuatro técnicas aplicables.`;
const VARIANT_INSTRUCTIONS = `${JSON_RULES} Formato: {\"variants\":[{\"id\":\"id\",\"approach\":\"enfoque\",\"content\":\"prompt completo\"}]}. Devuelve entre dos y cinco variantes completas con enfoques distintos.`;
const PROPOSAL_INSTRUCTIONS = `${JSON_RULES} Formato: {\"content\":\"prompt completo\",\"changeSummary\":\"resumen breve\"}. Conserva el objetivo y los hechos del prompt; no inventes datos ni solicites razonamiento privado.`;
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
  ): Promise<ImprovementResult<T>> {
    const project = await this.projects.findProjectById(projectId);
    if (!project) throw new PromptProjectNotFoundError(projectId);
    const active = (await this.projects.listVersions(projectId)).at(-1);
    if (!active) throw new PromptVersionConflictError();
    const provider = this.providerFactory();
    const maxOutputTokens = estimateOutputTokens(outputKey, active.content.length, copies);
    // Si no cabe, se avisa antes de gastar una llamada que terminaría truncada.
    if (maxOutputTokens > MAX_IMPROVEMENT_OUTPUT_TOKENS) throw new AiOutputLimitError(provider.type);
    const result = await provider.generateText({
      instructions,
      input: JSON.stringify({ source: active.content, parameters, output: outputKey }),
      responseSchema: IMPROVEMENT_SCHEMAS[outputKey],
      maxOutputTokens,
    });
    return { sourceVersionNumber: active.number, data: parse(parseProviderJson(result.text), active.content) };
  }
}
