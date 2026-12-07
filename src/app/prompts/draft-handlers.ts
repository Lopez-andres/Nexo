import type { PromptDraftService } from "@/application/prompt-draft-service";
import { ValidationError, PromptVersionConflictError } from "@/domain/errors";
import type { ResponseLengthSetting, SectionDecision } from "@/domain/prompt-draft";

export type DraftResult<T> = { ok: true; data: T } | { ok: false; message: string };
async function run<T>(action: () => Promise<T>): Promise<DraftResult<T>> {
  try { return { ok: true, data: await action() }; }
  catch (error) {
    if (error instanceof ValidationError || error instanceof PromptVersionConflictError) return { ok: false, message: error.message };
    return { ok: false, message: "No se pudo completar la operación. Sus cambios siguen disponibles; inténtelo de nuevo." };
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
export function handleGenerateDraft(service: () => PromptDraftService, input: { projectId: string; expectedActiveVersionNumber: number; expectedMarkdown: string }): Promise<DraftResult<number>> {
  if (typeof input.expectedMarkdown !== "string") return Promise.resolve({ ok: false, message: "Revise la vista previa antes de guardar." });
  return run(async () => (await service().generateDraft(input.projectId, input.expectedActiveVersionNumber, input.expectedMarkdown)).number);
}
