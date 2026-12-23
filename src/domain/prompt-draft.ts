import { ValidationError } from "./errors";
import {
  PROMPT_SECTION_KEYS,
  type PromptAnalysisResult,
  type PromptAnalysisSection,
  type PromptSectionKey,
} from "./prompt-analysis";

export type SectionDecisionState = "pending" | "confirmed" | "answered" | "omitted";
export interface SectionDecision {
  readonly sectionKey: PromptSectionKey;
  readonly state: SectionDecisionState;
  readonly selectedOptions: readonly string[];
  readonly customText: string | null;
  readonly editedText: string | null;
}
export function pendingDecision(sectionKey: PromptSectionKey): SectionDecision {
  return { sectionKey, state: "pending", selectedOptions: [], customText: null, editedText: null };
}

export const MAX_SECTION_TEXT_LENGTH = 4000;
export const DRAFT_WARNING_LENGTH = 12000;

/** En español y en inglés, cada grupo en el orden de `PROMPT_SECTION_KEYS`. */
export const SECTION_HEADINGS = ["rol", "tarea", "audiencia", "contexto", "tono", "formato", "ejemplos", "role", "task", "audience", "context", "tone", "format", "examples"];
/** Sección que abre un encabezado, en cualquiera de los dos idiomas: la IA puede no usar el del borrador. */
const sectionHeading = (line: string): PromptSectionKey | null => {
  const title = /^#{1,3}\s+(.+?)\s*:?\s*$/.exec(line)?.[1]?.toLowerCase();
  const position = title === undefined ? -1 : SECTION_HEADINGS.indexOf(title);
  return PROMPT_SECTION_KEYS[position % PROMPT_SECTION_KEYS.length] ?? null;
};

/**
 * Quita de un prompt reescrito las secciones que el borrador no tenía: las que
 * el autor omitió no se añaden (NEXO-PROMPT-006 y 011).
 */
export function removeSectionsMissingFromDraft(rewritten: string, draft: string): string {
  const allowed = new Set(draft.split("\n").map(sectionHeading));
  let fenced = false;
  let dropping = false;
  const kept = rewritten.split("\n").filter((line) => {
    if (line.trimStart().startsWith("```")) fenced = !fenced;
    else if (!fenced && /^#{1,3}\s/.test(line)) {
      const heading = sectionHeading(line);
      dropping = heading !== null && !allowed.has(heading);
    }
    return !dropping;
  });
  return kept.join("\n").trimEnd() + "\n";
}

export function validateSectionDecision(section: PromptAnalysisSection, decision: SectionDecision): void {
  if (section.key !== decision.sectionKey)
    throw new ValidationError("sectionKey", "La decisión no pertenece a la sección indicada.");
  if (!["pending", "confirmed", "answered", "omitted"].includes(decision.state))
    throw new ValidationError("state", "Seleccione una decisión válida.");
  if (
    !Array.isArray(decision.selectedOptions) ||
    (decision.customText !== null && typeof decision.customText !== "string") ||
    (decision.editedText !== null && typeof decision.editedText !== "string")
  )
    throw new ValidationError("decision", "Revise los datos de la decisión.");
  for (const value of [decision.customText, decision.editedText]) {
    const excess = value === null ? 0 : [...value].length - MAX_SECTION_TEXT_LENGTH;
    if (excess > 0) throw new ValidationError("text", `Reduzca el texto en ${excess} caracteres.`);
  }
  if (
    decision.selectedOptions.some((option) => !section.options.includes(option)) ||
    new Set(decision.selectedOptions).size !== decision.selectedOptions.length
  )
    throw new ValidationError("selectedOptions", "Seleccione opciones disponibles sin repetirlas.");
  if (decision.state === "confirmed" && section.status !== "complete")
    throw new ValidationError("state", "Solo puede confirmar una sección completa.");
  if (
    decision.state === "answered" &&
    !decision.selectedOptions.length &&
    !decision.customText?.trim() &&
    !(section.status === "complete" && decision.editedText?.trim())
  )
    throw new ValidationError("state", "Seleccione una opción o escriba una respuesta.");
}

/** Partes elegidas o escritas para una sección, en el orden del análisis; vacío si se omitió o falta. */
export function sectionParts(section: PromptAnalysisSection, decision: SectionDecision): string[] {
  if (decision.state === "confirmed") return section.text ? [section.text] : [];
  if (decision.state !== "answered") return [];
  if (section.status === "complete" && decision.editedText?.trim()) return [decision.editedText];
  const parts = section.options.filter((option) => decision.selectedOptions.includes(option));
  if (decision.customText?.trim()) parts.push(decision.customText);
  return parts;
}

/** Texto de una sección en el borrador: una lista si tiene varias partes. */
export function sectionContent(section: PromptAnalysisSection, decision: SectionDecision): string {
  const parts = sectionParts(section, decision);
  return parts.length > 1 ? parts.map((part) => `- ${part}`).join("\n") : (parts[0] ?? "");
}

export interface SectionChange {
  readonly label: string;
  readonly section: PromptAnalysisSection;
  readonly decision: SectionDecision;
}

/**
 * Instrucción para aplicar una sola respuesta sobre un prompt ya escrito, sin
 * tocar lo demás ni lo editado a mano (NEXO-PROMPT-607).
 */
export function sectionChangeInstruction({ label, section, decision }: SectionChange): string {
  const lines = decision.state === "omitted"
    ? [`Quita del prompt la sección «${label}» y lo que dependa solo de ella.`]
    : [`Actualiza solo lo relativo a «${label}» para que recoja esta respuesta de la persona:`, sectionContent(section, decision)];
  lines.push("Conserva el resto del texto tal como está, con todo lo editado a mano.");
  return lines.join("\n\n");
}

/** El análisis devuelve códigos como «es» o «es-CO». */
export const isSpanish = (language: string): boolean => language.trim().toLowerCase().split(/[-_]/, 1)[0] === "es";

export function assembleDraft(
  analysis: PromptAnalysisResult,
  decisions: readonly SectionDecision[],
): { markdown: string; warning: boolean } {
  if (
    decisions.length !== PROMPT_SECTION_KEYS.length ||
    new Set(decisions.map((d) => d.sectionKey)).size !== PROMPT_SECTION_KEYS.length
  )
    throw new ValidationError("decisions", "Decida las siete secciones antes de generar.");
  const ordered = PROMPT_SECTION_KEYS.map((key) => {
    const section = analysis.sections.find((item) => item.key === key);
    const decision = decisions.find((item) => item.sectionKey === key);
    if (!section || !decision)
      throw new ValidationError("decisions", "Decida las siete secciones antes de generar.");
    validateSectionDecision(section, decision);
    return { section, decision };
  });
  if (ordered.some(({ decision }) => decision.state === "pending"))
    throw new ValidationError("decisions", "Decida todas las secciones antes de generar.");
  if (ordered.every(({ decision }) => decision.state === "omitted"))
    throw new ValidationError("decisions", "Incluya al menos una sección para generar el borrador.");
  const headings = isSpanish(analysis.language)
    ? ["Rol", "Tarea", "Audiencia", "Contexto", "Tono", "Formato", "Ejemplos"]
    : ["Role", "Task", "Audience", "Context", "Tone", "Format", "Examples"];
  const blocks: string[] = [];
  ordered.forEach(({ section, decision }, index) => {
    if (decision.state !== "omitted") blocks.push(`## ${headings[index]}\n\n${sectionContent(section, decision)}`);
  });
  const markdown = blocks.join("\n\n") + "\n";
  return { markdown, warning: [...markdown].length > DRAFT_WARNING_LENGTH };
}
