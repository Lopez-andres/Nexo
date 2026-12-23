import { ValidationError } from "@/domain/errors";
import type { AiProvider } from "@/domain/ports/ai-provider";
import {
  SKILL_DESCRIPTION_MAX, SKILL_IDEA_MAX, SKILL_NAME_MAX, SKILL_SECTION_HEADINGS, SKILL_SECTION_KEYS, SKILL_SECTION_MAX, SKILL_VARIANTS_MAX,
  type SkillSectionKey,
} from "@/domain/skill";
import { parseDescriptionVariants, parseSkillAnalysis, readSkillJson, type SkillAnalysis } from "@/domain/skill-analysis";
import { isSkillTarget, skillTargetLabel, type SkillTarget } from "@/domain/skill-targets";

/**
 * Casos de uso del creador de skills (SPEC-SKILL-001). Solo llaman al
 * proveedor cuando el usuario lo pide; no guardan nada (no hay repositorio).
 */

/** El pensamiento del modelo cuenta dentro de `max_tokens`: se deja margen. */
export const SKILL_OUTPUT_TOKENS = 16_000;

const str = { type: "string" } as const;
const nullableString = { anyOf: [{ type: "string" }, { type: "null" }] } as const;

export const SKILL_ANALYSIS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sections", "suggestedName", "suggestedDescription"],
  properties: {
    sections: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["key", "status", "text", "question"],
        properties: {
          key: { type: "string", enum: [...SKILL_SECTION_KEYS] },
          status: { type: "string", enum: ["provided", "inferred", "missing"] },
          text: nullableString,
          question: nullableString,
        },
      },
    },
    suggestedName: nullableString,
    suggestedDescription: nullableString,
  },
} as const;

export const SKILL_VARIANTS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["descriptions"],
  properties: { descriptions: { type: "array", items: str } },
} as const;

const JSON_RULES = "Devuelve únicamente JSON válido conforme al formato solicitado. No incluyas razonamiento privado ni texto fuera del JSON.";

const SECTION_GUIDE = [
  "purpose: para qué sirve la skill",
  "activation: cuándo debe activarse y cuándo no",
  "instructions: pasos o reglas que debe seguir el agente",
  "outputFormat: forma de la respuesta o del archivo que produce",
  "examples: ejemplos de entrada y salida",
  "constraints: restricciones y límites",
].join("; ");

const ANALYSIS_INSTRUCTIONS = `${JSON_RULES} Analiza la idea de una Agent Skill. Devuelve exactamente una entrada por sección (${SECTION_GUIDE}). Usa status "provided" si la idea lo dice de forma explícita (en text va ese contenido, fiel a la idea), "inferred" si lo deduces razonablemente (en text va tu propuesta) y "missing" si no hay base (text null). Para "inferred" y "missing" escribe en question una pregunta breve para el usuario; para "provided" question es null. Propón suggestedName en minúsculas con guiones (máximo ${SKILL_NAME_MAX} caracteres) y suggestedDescription (máximo ${SKILL_DESCRIPTION_MAX} caracteres) que diga qué hace la skill y cuándo usarla. Escribe en el idioma de la idea. No inventes datos concretos (nombres, cifras, rutas) que la idea no dé y no pidas razonamiento privado.`;

const VARIANTS_INSTRUCTIONS = `${JSON_RULES} Propón descripciones alternativas para el campo description de una Agent Skill. Cada una debe decir qué hace la skill y cuándo usarla, tener como máximo ${SKILL_DESCRIPTION_MAX} caracteres y un enfoque distinto de las demás. Escribe en el idioma de la idea y no inventes datos que el borrador no dé.`;

export interface SkillVariantsInput {
  readonly idea: string;
  readonly target: SkillTarget;
  readonly name: string;
  readonly description: string;
  readonly sections: Readonly<Partial<Record<SkillSectionKey, string>>>;
}

function requireIdea(idea: unknown): string {
  if (typeof idea !== "string" || idea.trim().length === 0) throw new ValidationError("idea", "Describe la idea de la skill.");
  if (idea.length > SKILL_IDEA_MAX) throw new ValidationError("idea", `La idea admite como máximo ${SKILL_IDEA_MAX} caracteres.`);
  return idea.trim();
}

function requireTarget(target: unknown): SkillTarget {
  if (!isSkillTarget(target)) throw new ValidationError("target", "Elige una herramienta de destino.");
  return target;
}

export class SkillCreatorService {
  constructor(private readonly providerFactory: () => AiProvider) {}

  async analyze(idea: string, target: SkillTarget): Promise<SkillAnalysis> {
    const cleanIdea = requireIdea(idea);
    const cleanTarget = requireTarget(target);
    const result = await this.providerFactory().generateText({
      instructions: ANALYSIS_INSTRUCTIONS,
      input: JSON.stringify({ idea: cleanIdea, target: skillTargetLabel(cleanTarget), output: "analysis" }),
      responseSchema: SKILL_ANALYSIS_SCHEMA,
      maxOutputTokens: SKILL_OUTPUT_TOKENS,
    });
    return parseSkillAnalysis(readSkillJson(result.text));
  }

  async generateDescriptionVariants(input: SkillVariantsInput, count: number): Promise<string[]> {
    if (!Number.isInteger(count) || count < 1 || count > SKILL_VARIANTS_MAX) {
      throw new ValidationError("count", `Pide entre 1 y ${SKILL_VARIANTS_MAX} descripciones.`);
    }
    const idea = requireIdea(input.idea);
    const target = requireTarget(input.target);
    if (typeof input.name !== "string" || input.name.length > SKILL_NAME_MAX) throw new ValidationError("name", "El nombre no es válido.");
    if (typeof input.description !== "string" || input.description.length > SKILL_DESCRIPTION_MAX) {
      throw new ValidationError("description", "La descripción no es válida.");
    }
    const sections: Record<string, string> = {};
    for (const key of SKILL_SECTION_KEYS) {
      const text = input.sections[key];
      if (text === undefined) continue;
      if (typeof text !== "string" || text.length > SKILL_SECTION_MAX) throw new ValidationError(key, "Una sección no es válida.");
      if (text.trim().length === 0) continue;
      sections[SKILL_SECTION_HEADINGS[key]] = text.trim();
    }
    const result = await this.providerFactory().generateText({
      instructions: `${VARIANTS_INSTRUCTIONS} Devuelve exactamente ${count} descripciones.`,
      input: JSON.stringify({ idea, target: skillTargetLabel(target), name: input.name, currentDescription: input.description, sections, output: "descriptions" }),
      responseSchema: SKILL_VARIANTS_SCHEMA,
      maxOutputTokens: SKILL_OUTPUT_TOKENS,
    });
    return parseDescriptionVariants(readSkillJson(result.text), count);
  }
}
