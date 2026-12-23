"use server";
import { getPromptDraftService } from "@/infrastructure/composition";
import type { ResponseLengthSetting, SectionDecision } from "@/domain/prompt-draft";
import { handlePreviewDraft, handleSaveDecision, handleSaveSettings } from "./draft-handlers";

export async function saveDraftDecisionAction(input: { projectId: string; analysisId: string; decision: SectionDecision }) { return handleSaveDecision(getPromptDraftService, input); }
export async function saveDraftSettingsAction(input: { projectId: string; analysisId: string; settings: ResponseLengthSetting }) { return handleSaveSettings(getPromptDraftService, input); }
export async function previewDraftAction(input: { projectId: string; analysisId: string }) { return handlePreviewDraft(getPromptDraftService, input); }
