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

export function parsePromptDiagnosis(value: unknown, source: string): PromptFinding[] {
  const root = record(value);
  if (!root || "score" in root || "overallScore" in root || !Array.isArray(root.findings)) throw new InvalidPromptImprovementError("diagnosis_shape");
  return root.findings.map((item) => {
    const finding = record(item);
    const evidence = finding && text(finding.evidence, 500);
    const issue = finding && text(finding.issue, 500);
    const suggestion = finding && text(finding.suggestion, 500);
    if (!finding || !["high", "medium", "low"].includes(String(finding.severity)) || !evidence || !source.includes(evidence) || !issue || !suggestion) {
      throw new InvalidPromptImprovementError("diagnosis_finding");
    }
    return { severity: finding.severity as FindingSeverity, evidence, issue, suggestion };
  });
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

export function parseProviderJson(textValue: string): unknown {
  try { return JSON.parse(textValue) as unknown; }
  catch { throw new InvalidPromptImprovementError("invalid_json"); }
}
