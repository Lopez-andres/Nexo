import { getPromptAnalysisService, getPromptImprovementService, getSkillCreatorService, requireAccess } from "@/infrastructure/composition";

import { handleAiRequest } from "./handle-ai-request";

/** Se ejecuta en el servidor: la API key y el SDK nunca llegan al navegador. */
export function POST(request: Request): Promise<Response> {
  return handleAiRequest(request, { authorize: requireAccess, analysis: getPromptAnalysisService, improvement: getPromptImprovementService, skills: getSkillCreatorService });
}
