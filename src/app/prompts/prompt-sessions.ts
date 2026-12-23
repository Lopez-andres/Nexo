import type { PromptProposal } from "@/domain/prompt-improvement";

import { callAi } from "../_components/ai-call";
import { onBeforeSignOut } from "../_components/before-sign-out";
import { trackAiCall } from "../_components/activity";
import type { SoundName } from "../_components/sounds";
import { saveTextAction } from "./actions";
import type { AnalyzeResult } from "./analysis-handlers";
import { previewDraftAction, saveDraftDecisionAction } from "./draft-actions";
import type { ImprovementResult } from "./improvement-handlers";
import { PromptSession, type PromptOperation, type PromptSessionData, type PromptSessionServices } from "./prompt-session";

/**
 * Prompts abiertos en esta pestaña. Solo en memoria: ir a Skills y volver
 * retoma el trabajo, y recargar parte de lo guardado en la base.
 */

const DONE_SOUND: Record<PromptOperation, SoundName> = { analyze: "levelup", write: "levelup", adjust: "coin" };

async function improve(input: { readonly projectId: string; readonly action: "adjust" | "rewrite"; readonly instruction?: string; readonly content?: string }) {
  const result = await callAi<ImprovementResult<{ readonly data: PromptProposal }>>("prompts.improve", input);
  return result.ok ? { ok: true as const, data: result.data.data } : result;
}

const services: PromptSessionServices = {
  saveText: (input) => saveTextAction(input).then((result) => { historyChanged = true; return result; }),
  analyze: (projectId) => callAi<AnalyzeResult>("prompts.analyze", { projectId }).then((result) => { historyChanged = true; return result; }),
  saveDecision: (projectId, analysisId, decision) => saveDraftDecisionAction({ projectId, analysisId, decision }),
  preview: (projectId, analysisId) => previewDraftAction({ projectId, analysisId }),
  rewrite: (projectId, draft) => improve({ projectId, action: "rewrite", content: draft }),
  adjust: (projectId, instruction) => improve({ projectId, action: "adjust", instruction }),
  track: (kind) => trackAiCall("prompts", `prompts.${kind}`, DONE_SOUND[kind]),
  now: () => Date.now(),
};

const sessions = new Map<string, PromptSession>();
let historyChanged = false;

/** El historial cambió desde la última vez que se mostró: el navegador podría tener una copia vieja. */
export function takeHistoryChange(): boolean {
  const changed = historyChanged;
  historyChanged = false;
  return changed;
}

export function markHistoryChanged(): void {
  historyChanged = true;
}

export function openPromptSession(data: PromptSessionData): PromptSession {
  // En el servidor no se comparte nada entre peticiones.
  if (typeof window === "undefined") return new PromptSession(data, services);
  const open = sessions.get(data.projectId);
  if (open) {
    open.hydrate(data);
    return open;
  }
  if (sessions.size === 0) watchPage();
  const session = new PromptSession(data, services);
  sessions.set(data.projectId, session);
  return session;
}

let reloadChecked = false;

/**
 * La primera vez tras recargar: el guardado que salió al cerrar la página pudo
 * llegar a la base después de que el servidor leyera el texto anterior.
 */
export function takeReload(): boolean {
  if (reloadChecked) return false;
  reloadChecked = true;
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return navigation?.type === "reload";
}

/** Al ocultar la página se guarda lo pendiente; al cerrarla con algo a medias, el navegador avisa. */
function watchPage(): void {
  const flushAll = () => { for (const session of sessions.values()) if (session.hasUnsavedText()) void session.flush(); };
  onBeforeSignOut(async () => {
    const saved = await Promise.all([...sessions.values()].map((session) => (session.hasUnsavedText() ? session.flush() : true)));
    return saved.every(Boolean);
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushAll(); });
  window.addEventListener("pagehide", flushAll);
  window.addEventListener("beforeunload", (event) => {
    if (![...sessions.values()].some((session) => session.hasUnsavedText() || session.getState().operation)) return;
    event.preventDefault();
  });
}
