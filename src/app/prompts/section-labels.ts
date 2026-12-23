import type { PromptAnalysisSection, PromptSectionKey } from "@/domain/prompt-analysis";
import { sectionParts, type SectionDecision } from "@/domain/prompt-draft";

import type { StepState } from "../_components/step-track";
import type { SummaryItem } from "../_components/step-summary";

export const SECTION_LABELS: Record<PromptSectionKey, string> = {
  role: "Rol",
  task: "Tarea",
  audience: "Audiencia",
  context: "Contexto",
  tone: "Tono",
  format: "Formato",
  examples: "Ejemplos",
};

/** Cómo se cuenta cada sección en «Resumen del paso» (NEXO-UI-022). */
const RESOLVED_LABELS: Record<PromptSectionKey, string> = {
  role: "Rol establecido",
  task: "Tarea definida",
  audience: "Audiencia definida",
  context: "Contexto agregado",
  tone: "Tono elegido",
  format: "Formato elegido",
  examples: "Ejemplos definidos",
};

/** Estado de una sección en la franja, según lo guardado. */
export function sectionState(section: PromptAnalysisSection | undefined, decision: SectionDecision | undefined): StepState {
  if (!section || !decision) return "idle";
  if (decision.state === "omitted") return "omitted";
  if (decision.state !== "pending") return "done";
  return section.status === "complete" ? "detected" : "pending";
}

/** Decisiones ya tomadas, en el orden de las secciones. */
export function summarizeDecisions(sections: readonly PromptAnalysisSection[], decisions: readonly SectionDecision[]): SummaryItem[] {
  return sections.flatMap((section, index): SummaryItem[] => {
    const decision = decisions[index];
    if (!decision || decision.state === "pending") return [];
    if (decision.state === "omitted") return [{ id: section.key, label: `${SECTION_LABELS[section.key]}: no se incluye`, text: null }];
    return [{ id: section.key, label: RESOLVED_LABELS[section.key], text: sectionParts(section, decision).join(" · ") }];
  });
}
