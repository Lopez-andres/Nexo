import type { SkillAnswers } from "@/domain/skill-answers";
import { composeSkillAnswer } from "@/domain/skill-answers";
import { SKILL_SECTION_KEYS, type SkillSectionKey } from "@/domain/skill";
import type { SkillChangeKind } from "@/domain/skill-analysis";

import type { SummaryItem } from "../_components/step-summary";
import type { SkillStep } from "./skill-session";

export const STEP_LABELS: Readonly<Record<SkillStep, string>> = {
  purpose: "Propósito",
  activation: "Cuándo usarla",
  instructions: "Instrucciones",
  outputFormat: "Formato",
  examples: "Ejemplos",
  constraints: "Límites",
  meta: "Nombre",
};

const RESOLVED_LABELS: Readonly<Record<SkillSectionKey, string>> = {
  purpose: "Propósito definido",
  activation: "Activadores definidos",
  instructions: "Instrucciones definidas",
  outputFormat: "Formato elegido",
  examples: "Ejemplos definidos",
  constraints: "Límites definidos",
};

export const CHANGE_LABELS: Readonly<Record<SkillChangeKind, string>> = {
  reordered: "Reordenado",
  clarified: "Precisado",
  added: "Agregado",
};

/** Decisiones ya tomadas, en el orden de las secciones. */
export function summarizeAnswers(answers: SkillAnswers): SummaryItem[] {
  return SKILL_SECTION_KEYS.flatMap((key): SummaryItem[] => {
    const answer = answers[key];
    if (answer.state === "pending") return [];
    return answer.state === "omitted"
      ? [{ id: key, label: `${STEP_LABELS[key]}: no se incluye`, text: null }]
      : [{ id: key, label: RESOLVED_LABELS[key], text: composeSkillAnswer(answer).replace(/^- /gm, "").split(/\n+/).join(" · ") }];
  });
}
