import type { PromptDraftService } from "@/application/prompt-draft-service";
import { UnauthenticatedError, ValidationError } from "@/domain/errors";
import type { SectionDecision } from "@/domain/prompt-draft";

import { SESSION_EXPIRED_MESSAGE } from "../_components/session-expired";

export type DraftResult<T> = { ok: true; data: T } | { ok: false; message: string };
async function run<T>(action: () => Promise<T>): Promise<DraftResult<T>> {
  try { return { ok: true, data: await action() }; }
  catch (error) {
    if (error instanceof ValidationError) return { ok: false, message: error.message };
    if (error instanceof UnauthenticatedError) return { ok: false, message: SESSION_EXPIRED_MESSAGE };
    return { ok: false, message: "No se pudo guardar tu respuesta. Sigue en pantalla; inténtalo de nuevo." };
  }
}
export function handleSaveDecision(service: () => PromptDraftService, input: { projectId: string; analysisId: string; decision: SectionDecision }): Promise<DraftResult<void>> {
  return run(() => service().saveDecision(input.projectId, input.analysisId, input.decision));
}
export function handlePreviewDraft(service: () => PromptDraftService, input: { projectId: string; analysisId: string }): Promise<DraftResult<{ markdown: string; warning: boolean }>> {
  return run(() => service().preview(input.projectId, input.analysisId));
}
