"use server";
import { getPromptDraftService } from "@/infrastructure/composition";
import type { SectionDecision } from "@/domain/prompt-draft";
import { handlePreviewDraft, handleSaveDecision } from "./draft-handlers";

export async function saveDraftDecisionAction(input: { projectId: string; analysisId: string; decision: SectionDecision }) { return handleSaveDecision(getPromptDraftService, input); }
export async function previewDraftAction(input: { projectId: string; analysisId: string }) { return handlePreviewDraft(getPromptDraftService, input); }
