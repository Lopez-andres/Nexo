import type { SkillCreatorService } from "@/application/skill-creator-service";
import { ValidationError } from "@/domain/errors";
import { AiOutputLimitError, AiProviderError } from "@/domain/ports/ai-provider";
import { SKILL_SECTION_KEYS, type SkillSectionKey } from "@/domain/skill";
import { InvalidSkillResultError, type SkillAnalysis } from "@/domain/skill-analysis";
import { isSkillTarget } from "@/domain/skill-targets";

/**
 * Acciones del creador de skills (SPEC-SKILL-001). Las entradas llegan del
 * navegador y no son confiables: se validan aquí y en el caso de uso. Los
 * errores se traducen a mensajes que conservan el borrador.
 */

export type SkillActionResult<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly message: string };

export const SKILL_MESSAGES = {
  failure: "No se pudo completar la acción. Tu borrador sigue en pantalla; inténtalo de nuevo.",
  unavailable: "El proveedor de IA no respondió. Tu borrador sigue en pantalla; inténtalo de nuevo en unos minutos.",
  configuration: "La IA no está configurada en este servidor. Puedes escribir las secciones a mano y exportar igual.",
  invalid: "El proveedor devolvió un resultado con formato no válido. Tu borrador no cambió; puedes reintentar.",
  tooLong: "La respuesta sería demasiado larga. Acorta la idea o pide menos descripciones; tu borrador sigue en pantalla.",
} as const;

export interface SkillActionInput {
  readonly action: unknown;
  readonly idea?: unknown;
  readonly target?: unknown;
  readonly name?: unknown;
  readonly description?: unknown;
  readonly sections?: unknown;
  readonly count?: unknown;
}

function toFailure(error: unknown): { ok: false; message: string } {
  if (error instanceof ValidationError) return { ok: false, message: error.message };
  if (error instanceof AiOutputLimitError) return { ok: false, message: SKILL_MESSAGES.tooLong };
  if (error instanceof AiProviderError) {
    if (error.retryable) return { ok: false, message: SKILL_MESSAGES.unavailable };
    return { ok: false, message: error.message.includes("configuración") || error.message.includes("Falta la variable") ? SKILL_MESSAGES.configuration : SKILL_MESSAGES.invalid };
  }
  if (error instanceof InvalidSkillResultError) {
    console.error(`[ai] resultado de skill descartado por no cumplir el contrato (${error.reason}).`);
    return { ok: false, message: SKILL_MESSAGES.invalid };
  }
  // Solo el tipo de error: nunca la idea ni la respuesta del proveedor.
  console.error(`[skills] acción falló (${error instanceof Error ? error.name : "unknown"}).`);
  return { ok: false, message: SKILL_MESSAGES.failure };
}

function readSections(value: unknown): Partial<Record<SkillSectionKey, string>> | null {
  if (value === undefined) return {};
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const sections: Partial<Record<SkillSectionKey, string>> = {};
  for (const [key, text] of Object.entries(value)) {
    if (!(SKILL_SECTION_KEYS as readonly string[]).includes(key) || typeof text !== "string") return null;
    sections[key as SkillSectionKey] = text;
  }
  return sections;
}

export async function handleSkillAction(
  service: () => SkillCreatorService,
  input: SkillActionInput,
): Promise<SkillActionResult<SkillAnalysis | string[]>> {
  if (typeof input.idea !== "string" || !isSkillTarget(input.target)) return { ok: false, message: SKILL_MESSAGES.failure };
  try {
    if (input.action === "analyze") return { ok: true, data: await service().analyze(input.idea, input.target) };
    if (input.action === "variants") {
      const sections = readSections(input.sections);
      if (sections === null || typeof input.name !== "string" || typeof input.description !== "string" || typeof input.count !== "number") {
        return { ok: false, message: SKILL_MESSAGES.failure };
      }
      const variants = await service().generateDescriptionVariants(
        { idea: input.idea, target: input.target, name: input.name, description: input.description, sections },
        input.count,
      );
      return { ok: true, data: variants };
    }
    return { ok: false, message: SKILL_MESSAGES.failure };
  } catch (error) {
    return toFailure(error);
  }
}
