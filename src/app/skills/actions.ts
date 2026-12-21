"use server";

import type { SkillAnalysis } from "@/domain/skill-analysis";
import type { SkillSectionKey } from "@/domain/skill";
import type { SkillTarget } from "@/domain/skill-targets";
import { getSkillCreatorService } from "@/infrastructure/composition";

import { handleSkillAction, type SkillActionResult } from "./handlers";

/** Analiza la idea solo cuando el usuario lo pide (NEXO-SKILL-001). */
export async function analyzeSkillAction(input: { idea: string; target: SkillTarget }): Promise<SkillActionResult<SkillAnalysis>> {
  return handleSkillAction(getSkillCreatorService, { action: "analyze", ...input }) as Promise<SkillActionResult<SkillAnalysis>>;
}

/** Propone hasta cinco descripciones (NEXO-SKILL-007). */
export async function describeSkillAction(input: {
  idea: string;
  target: SkillTarget;
  name: string;
  description: string;
  sections: Partial<Record<SkillSectionKey, string>>;
  count: number;
}): Promise<SkillActionResult<string[]>> {
  return handleSkillAction(getSkillCreatorService, { action: "variants", ...input }) as Promise<SkillActionResult<string[]>>;
}
