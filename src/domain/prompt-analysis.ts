import { DomainError } from "./errors";
import type { AiProviderType } from "./ports/ai-provider";
import type { PromptProjectId } from "./prompt-project";

/**
 * Análisis estructurado de un prompt (SPEC-AI-001).
 *
 * Reglas del contrato:
 * - siempre aparecen las siete secciones, en este orden;
 * - `complete` exige `text` no vacío;
 * - `missing` y `unclear` exigen `question` no vacía;
 * - `options` tiene entre cero y cinco valores únicos;
 * - no se admiten claves adicionales.
 */
export const PROMPT_SECTION_KEYS = [
  "role",
  "task",
  "audience",
  "context",
  "tone",
  "format",
  "examples",
] as const;
export type PromptSectionKey = (typeof PROMPT_SECTION_KEYS)[number];

export const PROMPT_SECTION_STATUSES = ["complete", "missing", "unclear"] as const;
export type PromptSectionStatus = (typeof PROMPT_SECTION_STATUSES)[number];

export const MAX_SECTION_OPTIONS = 5;

export interface PromptAnalysisSection {
  readonly key: PromptSectionKey;
  readonly status: PromptSectionStatus;
  readonly text: string | null;
  readonly question: string | null;
  readonly options: readonly string[];
}

/** Parte del análisis que produce el proveedor, ya validada. */
export interface PromptAnalysisResult {
  readonly language: string;
  readonly sections: readonly PromptAnalysisSection[];
}

export type PromptAnalysisId = string;

export interface PromptAnalysis extends PromptAnalysisResult {
  readonly id: PromptAnalysisId;
  readonly projectId: PromptProjectId;
  /** Texto analizado y la revisión que tenía entonces (ADR-008). */
  readonly sourceTextId: string;
  readonly sourceRevision: number;
  readonly providerType: AiProviderType;
  readonly model: string;
  readonly createdAt: Date;
}

export interface NewPromptAnalysis extends PromptAnalysisResult {
  readonly projectId: PromptProjectId;
  /** Texto analizado y la revisión que tenía entonces (ADR-008). */
  readonly sourceTextId: string;
  readonly sourceRevision: number;
  readonly providerType: AiProviderType;
  readonly model: string;
}

/**
 * El resultado no cumple el contrato. `reason` indica la ruta del fallo
 * (por ejemplo `sections[2].question`) y nunca repite el contenido recibido.
 */
export class InvalidPromptAnalysisError extends DomainError {
  constructor(readonly reason: string) {
    super("invalid_prompt_analysis", `El análisis no cumple el contrato: ${reason}.`);
  }
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function requireExactKeys(value: Json, keys: readonly string[], path: string): void {
  const actual = Object.keys(value);
  for (const key of actual) {
    if (!keys.includes(key)) throw new InvalidPromptAnalysisError(`${path} contiene una clave no permitida`);
  }
  for (const key of keys) {
    if (!(key in value)) throw new InvalidPromptAnalysisError(`${path}.${key} es obligatorio`);
  }
}

/** Texto opcional: `null` o string; un string en blanco se normaliza a `null`. */
function optionalText(value: unknown, path: string): string | null {
  if (value === null) return null;
  if (typeof value !== "string") throw new InvalidPromptAnalysisError(`${path} debe ser texto o null`);
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseOptions(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) throw new InvalidPromptAnalysisError(`${path} debe ser una lista`);
  if (value.length > MAX_SECTION_OPTIONS) {
    throw new InvalidPromptAnalysisError(`${path} admite como máximo ${MAX_SECTION_OPTIONS} opciones`);
  }
  const seen = new Set<string>();
  return value.map((option, index) => {
    if (typeof option !== "string" || option.trim().length === 0) {
      throw new InvalidPromptAnalysisError(`${path}[${index}] debe ser texto no vacío`);
    }
    const trimmed = option.trim();
    const normalized = trimmed.toLocaleLowerCase();
    if (seen.has(normalized)) throw new InvalidPromptAnalysisError(`${path}[${index}] está repetida`);
    seen.add(normalized);
    return trimmed;
  });
}

function parseSection(value: unknown, index: number): PromptAnalysisSection {
  const path = `sections[${index}]`;
  if (!isObject(value)) throw new InvalidPromptAnalysisError(`${path} debe ser un objeto`);
  requireExactKeys(value, ["key", "status", "text", "question", "options"], path);

  const expectedKey = PROMPT_SECTION_KEYS[index];
  if (expectedKey === undefined || value.key !== expectedKey) {
    throw new InvalidPromptAnalysisError(`${path}.key debe ser "${expectedKey}" (orden estable)`);
  }
  const status = value.status;
  if (typeof status !== "string" || !(PROMPT_SECTION_STATUSES as readonly string[]).includes(status)) {
    throw new InvalidPromptAnalysisError(`${path}.status no es un estado admitido`);
  }

  const text = optionalText(value.text, `${path}.text`);
  const question = optionalText(value.question, `${path}.question`);
  const options = parseOptions(value.options, `${path}.options`);

  if (status === "complete" && text === null) {
    throw new InvalidPromptAnalysisError(`${path}.text es obligatorio cuando la sección está completa`);
  }
  if (status !== "complete" && question === null) {
    throw new InvalidPromptAnalysisError(`${path}.question es obligatoria cuando la sección falta o es ambigua`);
  }

  return { key: expectedKey, status: status as PromptSectionStatus, text, question, options };
}

/**
 * Separa el título de la respuesta del analizador y valida el resto. El título
 * no forma parte del análisis: si falta o no sirve, el análisis sigue siendo
 * válido (NEXO-PROMPT-609).
 */
export function parseAnalyzerOutput(value: unknown): { readonly title: unknown; readonly result: PromptAnalysisResult } {
  if (!isObject(value)) return { title: null, result: parsePromptAnalysisResult(value) };
  const { title, ...rest } = value;
  return { title, result: parsePromptAnalysisResult(rest) };
}

/**
 * Valida de forma estricta un resultado desconocido (por ejemplo, el JSON de
 * un proveedor) y lo convierte en un `PromptAnalysisResult` del dominio.
 */
export function parsePromptAnalysisResult(value: unknown): PromptAnalysisResult {
  if (!isObject(value)) throw new InvalidPromptAnalysisError("la raíz debe ser un objeto");
  requireExactKeys(value, ["language", "sections"], "raíz");

  const language = optionalText(value.language, "language");
  if (language === null) throw new InvalidPromptAnalysisError("language es obligatorio");

  if (!Array.isArray(value.sections)) throw new InvalidPromptAnalysisError("sections debe ser una lista");
  if (value.sections.length !== PROMPT_SECTION_KEYS.length) {
    throw new InvalidPromptAnalysisError(`sections debe tener exactamente ${PROMPT_SECTION_KEYS.length} elementos`);
  }

  return { language, sections: value.sections.map((section, index) => parseSection(section, index)) };
}
