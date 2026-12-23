import { DomainError } from "./errors";
import { readProviderJson } from "./provider-json";
import {
  SKILL_DESCRIPTION_MAX, SKILL_SECTION_KEYS, isSkillSectionKey, validateSkillDescription, validateSkillDraft, validateSkillName,
  type SkillDraft, type SkillSection, type SkillSectionKey,
} from "./skill";
import type { SkillTarget } from "./skill-practices";

/**
 * Contratos de las respuestas de IA del creador de skills (SPEC-SKILL-001 y 002).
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
  readonly options: readonly string[];
}

export interface SkillAnalysis {
  readonly sections: Readonly<Record<SkillSectionKey, SkillAnalysisSection>>;
  readonly suggestedName: string | null;
  readonly suggestedDescription: string | null;
}

const QUESTION_MAX = 500;
const OPTION_MAX = 300;
export const SKILL_OPTIONS_MAX = 5;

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
    sections.set(section.key, { status, text: status === "missing" ? null : text, question, options: readOptions(section.options) });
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

/** Una opción vacía, repetida o demasiado larga se descarta sin anular el análisis. */
function readOptions(value: unknown): string[] {
  const options: string[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const option = optionalText(item, OPTION_MAX);
    if (option && !options.some((other) => other.toLowerCase() === option.toLowerCase())) options.push(option);
  }
  return options.slice(0, SKILL_OPTIONS_MAX);
}

export const SKILL_CHANGE_KINDS = ["reordered", "clarified", "added"] as const;
export type SkillChangeKind = (typeof SKILL_CHANGE_KINDS)[number];
export interface SkillChange { readonly kind: SkillChangeKind; readonly text: string }

/** Skill moldeada por la IA con la lista de lo que ajustó (NEXO-SKILL-015). */
export interface ShapedSkill {
  readonly draft: SkillDraft;
  readonly changes: readonly SkillChange[];
}

export interface SkillShapeSource {
  readonly name: string;
  readonly description: string;
  /** Solo las secciones con contenido; las demás se omitieron. */
  readonly sections: Readonly<Partial<Record<SkillSectionKey, string>>>;
}

const CHANGES_MAX = 20;

/**
 * Lee la skill moldeada. Una sección que la persona no incluyó se descarta
 * (NEXO-SKILL-016), una que falta conserva su texto y un nombre o una
 * descripción inválidos dejan lo que había (NEXO-SKILL-019).
 */
export function parseShapedSkill(value: unknown, source: SkillShapeSource, target: SkillTarget): ShapedSkill {
  const root = record(value);
  if (!root || !Array.isArray(root.sections)) throw new InvalidSkillResultError("shape_structure");
  const written = new Map<SkillSectionKey, string>();
  for (const item of root.sections) {
    const section = record(item);
    const text = optionalText(section?.text, Number.POSITIVE_INFINITY);
    if (section && isSkillSectionKey(section.key) && text) written.set(section.key, demoteHeadings(text));
  }
  if (written.size === 0 && Object.keys(source.sections).length > 0) throw new InvalidSkillResultError("shape_empty");

  const sections = Object.fromEntries(SKILL_SECTION_KEYS.map((key): [SkillSectionKey, SkillSection] => {
    const original = source.sections[key];
    if (!original) return [key, { text: "", status: "omitted" }];
    // Los activadores pasan a `description`: es la única sección que puede desaparecer.
    const text = written.get(key) ?? (key === "activation" ? "" : original);
    return [key, { text, status: text ? "answered" : "omitted" }];
  })) as Record<SkillSectionKey, SkillSection>;

  const name = optionalText(root.name, Number.POSITIVE_INFINITY);
  const description = optionalText(root.description, Number.POSITIVE_INFINITY);
  const describes = description !== null && validateSkillDescription(description) === null;
  // Si la descripción no sirve, los activadores tampoco llegaron: se conservan en su sección.
  if (!describes && source.sections.activation && !written.has("activation")) sections.activation = { text: source.sections.activation, status: "answered" };
  const draft: SkillDraft = {
    name: name !== null && validateSkillName(name, target) === null ? name : source.name,
    description: describes ? description : source.description,
    sections,
  };
  const issue = validateSkillDraft(draft, target).find(({ level }) => level === "error");
  if (issue) throw new InvalidSkillResultError(`shape_${issue.field}`);
  return { draft, changes: readChanges(root.changes) };
}

function readChanges(value: unknown): SkillChange[] {
  return (Array.isArray(value) ? value : []).flatMap((item): SkillChange[] => {
    const change = record(item);
    const text = optionalText(change?.text, QUESTION_MAX);
    const kind = SKILL_CHANGE_KINDS.find((known) => known === change?.kind);
    return kind && text ? [{ kind, text }] : [];
  }).slice(0, CHANGES_MAX);
}

/** Los `#` de primer nivel son los encabezados del contrato: dentro de una sección bajan a `##`. */
function demoteHeadings(text: string): string {
  let fence: string | null = null;
  return text.split("\n").map((line) => {
    const mark = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && fence === null) fence = mark;
    else if (mark && fence !== null && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
    return fence === null && /^ {0,3}# /.test(line) ? line.replace("# ", "## ") : line;
  }).join("\n");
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
