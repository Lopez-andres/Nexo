import type { PromptDraftService } from "@/application/prompt-draft-service";
import { ValidationError } from "@/domain/errors";
import type { ResponseLengthSetting, SectionDecision } from "@/domain/prompt-draft";

export type DraftResult<T> = { ok: true; data: T } | { ok: false; message: string };
async function run<T>(action: () => Promise<T>): Promise<DraftResult<T>> {
  try { return { ok: true, data: await action() }; }
  catch (error) {
    if (error instanceof ValidationError) return { ok: false, message: error.message };
    return { ok: false, message: "No se pudo guardar tu respuesta. Sigue en pantalla; inténtalo de nuevo." };
  }
}
export function handleSaveDecision(service: () => PromptDraftService, input: { projectId: string; analysisId: string; decision: SectionDecision }): Promise<DraftResult<void>> {
  return run(() => service().saveDecision(input.projectId, input.analysisId, input.decision));
}
export function handleSaveSettings(service: () => PromptDraftService, input: { projectId: string; analysisId: string; settings: ResponseLengthSetting }): Promise<DraftResult<void>> {
  return run(() => service().saveSettings(input.projectId, input.analysisId, input.settings));
}
export function handlePreviewDraft(service: () => PromptDraftService, input: { projectId: string; analysisId: string }): Promise<DraftResult<{ markdown: string; warning: boolean }>> {
  return run(() => service().preview(input.projectId, input.analysisId));
}
