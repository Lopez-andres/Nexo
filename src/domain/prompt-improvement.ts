import { DomainError } from "./errors";

export type FindingSeverity = "high" | "medium" | "low";
export interface PromptFinding { readonly severity: FindingSeverity; readonly evidence: string; readonly issue: string; readonly suggestion: string }
export interface PromptTechnique { readonly id: string; readonly name: string; readonly purpose: string; readonly instruction: string }
export interface PromptVariant { readonly id: string; readonly approach: string; readonly content: string }
export interface PromptProposal { readonly content: string; readonly changeSummary: string }

export class InvalidPromptImprovementError extends DomainError {
  constructor(readonly reason: string) { super("invalid_prompt_improvement", "El proveedor devolvió un resultado con formato no válido."); }
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown, max: number): string | null {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max ? value.trim() : null;
}

const WRAPPING_CHARS = new Set(['"', "'", "“", "”", "«", "»", "…", "."]);

/** Recorta comillas y puntos suspensivos de los extremos sin expresiones regulares con retroceso. */
function trimWrapping(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && (WRAPPING_CHARS.has(value[start]!) || value[start] === " ")) start++;
  while (end > start && (WRAPPING_CHARS.has(value[end - 1]!) || value[end - 1] === " ")) end--;
  return value.slice(start, end);
}

/** Compara sin depender de espacios, comillas envolventes ni puntos suspensivos. */
function normalizeForMatch(value: string): string {
  return trimWrapping(value.split(/\s/).filter(Boolean).join(" "));
}

export function isLiteralEvidence(evidence: string, source: string): boolean {
  const needle = normalizeForMatch(evidence);
  return needle.length > 0 && normalizeForMatch(source).includes(needle);
}

/**
 * Devuelve solo los hallazgos válidos. Un hallazgo sin evidencia literal se
 * descarta en lugar de anular todo el diagnóstico; si ninguno es válido, el
 * contrato no se cumple. Cualquier puntaje que envíe el proveedor se ignora.
 */
export function parsePromptDiagnosis(value: unknown, source: string): PromptFinding[] {
  const root = record(value);
  if (!root || !Array.isArray(root.findings)) throw new InvalidPromptImprovementError("diagnosis_shape");
  const findings: PromptFinding[] = [];
  for (const item of root.findings) {
    const finding = record(item);
    const evidence = finding && text(finding.evidence, 500);
    const issue = finding && text(finding.issue, 500);
    const suggestion = finding && text(finding.suggestion, 500);
    if (!finding || !["high", "medium", "low"].includes(String(finding.severity)) || !evidence || !isLiteralEvidence(evidence, source) || !issue || !suggestion) {
      continue;
    }
    findings.push({ severity: finding.severity as FindingSeverity, evidence, issue, suggestion });
  }
  if (root.findings.length > 0 && findings.length === 0) throw new InvalidPromptImprovementError("diagnosis_finding");
  return findings;
}

export function parsePromptTechniques(value: unknown): PromptTechnique[] {
  const root = record(value);
  if (!root || !Array.isArray(root.techniques) || root.techniques.length > 4) throw new InvalidPromptImprovementError("techniques_shape");
  const techniques = root.techniques.map((item) => {
    const technique = record(item);
    const id = technique && text(technique.id, 64);
    const name = technique && text(technique.name, 120);
    const purpose = technique && text(technique.purpose, 500);
    const instruction = technique && text(technique.instruction, 1000);
    if (!id || !name || !purpose || !instruction) throw new InvalidPromptImprovementError("technique_item");
    return { id, name, purpose, instruction };
  });
  if (new Set(techniques.map((item) => item.id)).size !== techniques.length) throw new InvalidPromptImprovementError("technique_duplicate_id");
  return techniques;
}

export function parsePromptVariants(value: unknown): PromptVariant[] {
  const root = record(value);
  if (!root || !Array.isArray(root.variants) || root.variants.length < 2 || root.variants.length > 5) throw new InvalidPromptImprovementError("variants_count");
  const variants = root.variants.map((item) => {
    const variant = record(item);
    const id = variant && text(variant.id, 64);
    const approach = variant && text(variant.approach, 160);
    const content = variant && text(variant.content, 60_000);
    if (!id || !approach || !content) throw new InvalidPromptImprovementError("variant_item");
    return { id, approach, content };
  });
  if (new Set(variants.map((item) => item.id)).size !== variants.length) throw new InvalidPromptImprovementError("variant_duplicate_id");
  return variants;
}

export function parsePromptProposal(value: unknown): PromptProposal {
  const root = record(value);
  const content = root && text(root.content, 60_000);
  const changeSummary = root && text(root.changeSummary, 1000);
  if (!content || !changeSummary) throw new InvalidPromptImprovementError("proposal_shape");
  return { content, changeSummary };
}

/** Quita un bloque ```json … ``` que envuelva toda la respuesta; si no lo hay, la devuelve igual. */
function unwrapCodeFence(textValue: string): string {
  const trimmed = textValue.trim();
  if (!trimmed.startsWith("```") || !trimmed.endsWith("```") || trimmed.length < 6) return textValue;
  const firstLineEnd = trimmed.indexOf("\n");
  if (firstLineEnd < 0) return textValue;
  const language = trimmed.slice(3, firstLineEnd).trim().toLowerCase();
  if (language !== "" && language !== "json") return textValue;
  return trimmed.slice(firstLineEnd + 1, -3);
}

/** Acepta JSON puro o envuelto en un bloque de código Markdown. */
export function parseProviderJson(textValue: string): unknown {
  try { return JSON.parse(unwrapCodeFence(textValue)) as unknown; }
  catch { throw new InvalidPromptImprovementError("invalid_json"); }
}
