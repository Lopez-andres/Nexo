import { getPromptAnalysisService, getPromptImprovementService, getSkillCreatorService } from "@/infrastructure/composition";

import { handleAiRequest } from "./handle-ai-request";

/** Se ejecuta en el servidor: la API key y el SDK nunca llegan al navegador. */
export function POST(request: Request): Promise<Response> {
  return handleAiRequest(request, { analysis: getPromptAnalysisService, improvement: getPromptImprovementService, skills: getSkillCreatorService });
}
