"use server";

import { getPromptAnalysisService } from "@/infrastructure/composition";

import { handleAnalyzePrompt, type AnalyzeResult } from "./analysis-handlers";

/** Acción de servidor: la API key y el SDK nunca llegan al navegador. */
export async function analyzePromptAction(input: { projectId: string }): Promise<AnalyzeResult> {
  return handleAnalyzePrompt(getPromptAnalysisService, input);
}
