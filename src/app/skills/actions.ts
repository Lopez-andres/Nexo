"use server";

import type { SkillDraftInput } from "@/application/skill-creator-service";
import type { ShapedSkill, SkillAnalysis } from "@/domain/skill-analysis";
import type { SkillTarget } from "@/domain/skill-practices";
import { getSkillCreatorService } from "@/infrastructure/composition";

import { handleSkillAction, type SkillActionResult } from "./handlers";

/** Analiza la idea solo cuando la persona lo pide (NEXO-SKILL-001). */
export async function analyzeSkillAction(input: { idea: string; target: SkillTarget; toolName: string }): Promise<SkillActionResult<SkillAnalysis>> {
  return handleSkillAction(getSkillCreatorService, { ...input, action: "analyze" }) as Promise<SkillActionResult<SkillAnalysis>>;
}

/** Moldea la skill según la herramienta (NEXO-SKILL-015). */
export async function shapeSkillAction(input: SkillDraftInput): Promise<SkillActionResult<ShapedSkill>> {
  return handleSkillAction(getSkillCreatorService, { ...input, action: "shape" }) as Promise<SkillActionResult<ShapedSkill>>;
}

/** Propone hasta cinco descripciones (NEXO-SKILL-007). */
export async function describeSkillAction(input: SkillDraftInput & { count: number }): Promise<SkillActionResult<string[]>> {
  return handleSkillAction(getSkillCreatorService, { ...input, action: "variants" }) as Promise<SkillActionResult<string[]>>;
}
