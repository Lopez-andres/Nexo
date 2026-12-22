"use server";

import { getPromptImprovementService } from "@/infrastructure/composition";
import { handleImprovementAction } from "./improvement-handlers";

export async function improvePromptAction(input: {
  projectId: string;
  action: "diagnose" | "recommend" | "apply" | "variants" | "adjust" | "rewrite" | "confirm";
  techniques?: readonly { id: string; name: string; purpose: string; instruction: string }[];
  count?: number;
  instruction?: string;
  expectedVersionNumber?: number;
  content?: string;
}) {
  return handleImprovementAction(getPromptImprovementService, input);
}
