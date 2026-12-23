import type { PromptAnalysisService } from "@/application/prompt-analysis-service";
import type { PromptImprovementService } from "@/application/prompt-improvement-service";
import type { SkillCreatorService } from "@/application/skill-creator-service";

import { UnauthenticatedError } from "@/domain/errors";

import { SESSION_EXPIRED_MESSAGE } from "../../_components/session-expired";
import { handleAnalyzePrompt } from "../../prompts/analysis-handlers";
import { handleImprovementAction } from "../../prompts/improvement-handlers";
import { handleSkillAction } from "../../skills/handlers";

/** Las dependencias se resuelven al usarlas: sin configuración, el fallo es un aviso recuperable. */
export interface AiRequestDependencies {
  /** Lanza `UnauthenticatedError` si quien pide no puede usar Nexo. */
  readonly authorize: () => Promise<unknown>;
  readonly analysis: () => PromptAnalysisService;
  readonly improvement: () => PromptImprovementService;
  readonly skills: () => SkillCreatorService;
}

/** El mismo tope que Next.js pone a las acciones de servidor. */
export const MAX_AI_REQUEST_LENGTH = 1024 * 1024;

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const reject = (status: number) => Response.json({ error: "invalid_request" }, { status, headers: { "Cache-Control": "no-store" } });

/** Solo las páginas de Nexo pueden gastar llamadas: otro sitio abierto en el navegador, no. */
function isSameOrigin({ headers }: Request): boolean {
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (!origin || !host || !URL.canParse(origin)) return false;
  return new URL(origin).host === host;
}

/**
 * Única entrada HTTP a la IA. Los handlers validan la entrada y traducen los
 * errores; aquí no se registra nada de lo que escribió la persona.
 */
export async function handleAiRequest(request: Request, deps: AiRequestDependencies): Promise<Response> {
  if (!isSameOrigin(request)) return reject(403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reject(415);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_AI_REQUEST_LENGTH) return reject(413);
  const text = await request.text();
  if (text.length > MAX_AI_REQUEST_LENGTH) return reject(413);
  let body: unknown;
  try { body = JSON.parse(text); }
  catch { return reject(400); }
  if (!isObject(body) || !isObject(body.input)) return reject(400);

  // También para skills, que no leen la base: cada llamada cuesta dinero (NEXO-AUTH-006).
  try { await deps.authorize(); }
  catch (error) {
    if (error instanceof UnauthenticatedError) return Response.json({ ok: false, kind: "failure", message: SESSION_EXPIRED_MESSAGE }, { status: 401, headers: { "Cache-Control": "no-store" } });
    console.error(`[auth] no se pudo comprobar el acceso (${error instanceof Error ? error.name : "unknown"}).`);
    return reject(503);
  }

  const { input } = body;
  const respond = (result: unknown) => Response.json(result, { headers: { "Cache-Control": "no-store" } });
  switch (body.call) {
    case "prompts.analyze": return respond(await handleAnalyzePrompt(deps.analysis, { projectId: input.projectId }));
    case "prompts.improve": return respond(await handleImprovementAction(deps.improvement, { ...input, projectId: input.projectId, action: input.action }));
    case "skills": return respond(await handleSkillAction(deps.skills, { ...input, action: input.action }));
    default: return reject(400);
  }
}
