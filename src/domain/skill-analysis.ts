import { DomainError } from "./errors";
import { readProviderJson } from "./provider-json";
import {
  SKILL_DESCRIPTION_MAX, SKILL_SECTION_KEYS, isSkillSectionKey, validateSkillDescription, validateSkillName,
  type SkillSectionKey,
} from "./skill";

/**
 * Contratos de las respuestas de IA del creador de skills (SPEC-SKILL-001).
 * Son tolerantes con detalles que no cambian el resultado (una sugerencia
 * inválida se descarta) y estrictos con la estructura.
 */

export class InvalidSkillResultError extends DomainError {
  constructor(readonly reason: string) { super("invalid_skill_result", "El proveedor devolvió un resultado con formato no válido."); }
}

export const SKILL_ANALYSIS_STATUSES = ["provided", "inferred", "missing"] as const;
export type SkillAnalysisStatus = (typeof SKILL_ANALYSIS_STATUSES)[number];

export interface SkillAnalysisSection {
  readonly status: SkillAnalysisStatus;
  readonly text: string | null;
  readonly question: string | null;
}

export interface SkillAnalysis {
  readonly sections: Readonly<Record<SkillSectionKey, SkillAnalysisSection>>;
  readonly suggestedName: string | null;
  readonly suggestedDescription: string | null;
}

const QUESTION_MAX = 500;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function optionalText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

export function readSkillJson(textValue: string): unknown {
  const value = readProviderJson(textValue);
  if (value === undefined) throw new InvalidSkillResultError("invalid_json");
  return value;
}

export function parseSkillAnalysis(value: unknown): SkillAnalysis {
  const root = record(value);
  if (!root || !Array.isArray(root.sections)) throw new InvalidSkillResultError("analysis_shape");

  const sections = new Map<SkillSectionKey, SkillAnalysisSection>();
  for (const item of root.sections) {
    const section = record(item);
    if (!section || !isSkillSectionKey(section.key)) throw new InvalidSkillResultError("analysis_section_key");
    if (sections.has(section.key)) throw new InvalidSkillResultError("analysis_section_duplicate");
    // Un texto largo se conserva: la validación del borrador avisa del límite y el usuario lo recorta.
    const text = optionalText(section.text, Number.POSITIVE_INFINITY);
    const question = optionalText(section.question, QUESTION_MAX);
    const declared = (SKILL_ANALYSIS_STATUSES as readonly unknown[]).includes(section.status) ? section.status as SkillAnalysisStatus : "missing";
    // Sin texto no hay nada que mostrar como encontrado o inferido.
    const status = text === null ? "missing" : declared === "missing" ? "inferred" : declared;
    sections.set(section.key, { status, text: status === "missing" ? null : text, question });
  }
  if (sections.size !== SKILL_SECTION_KEYS.length) throw new InvalidSkillResultError("analysis_section_count");

  const name = optionalText(root.suggestedName, 200);
  const description = optionalText(root.suggestedDescription, SKILL_DESCRIPTION_MAX);
  return {
    sections: Object.fromEntries(SKILL_SECTION_KEYS.map((key) => [key, sections.get(key)!])) as Record<SkillSectionKey, SkillAnalysisSection>,
    suggestedName: name !== null && validateSkillName(name) === null ? name : null,
    suggestedDescription: description !== null && validateSkillDescription(description) === null ? description : null,
  };
}

/**
 * Descripciones alternativas: descarta las vacías, las demasiado largas y
 * las repetidas, y devuelve como máximo `count`. Si no queda ninguna, el
 * contrato no se cumple.
 */
export function parseDescriptionVariants(value: unknown, count: number): string[] {
  const root = record(value);
  if (!root || !Array.isArray(root.descriptions)) throw new InvalidSkillResultError("variants_shape");
  const unique: string[] = [];
  for (const item of root.descriptions) {
    const text = optionalText(item, SKILL_DESCRIPTION_MAX);
    if (text !== null && !unique.includes(text)) unique.push(text);
  }
  if (unique.length === 0) throw new InvalidSkillResultError("variants_empty");
  return unique.slice(0, count);
}
