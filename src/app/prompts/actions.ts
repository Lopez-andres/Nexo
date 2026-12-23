"use server";

import type { PromptTextSource } from "@/domain/prompt-text";
import { getCurrentOwnerProvider, getPromptProjectService } from "@/infrastructure/composition";

import { handleCreateProject, handleSaveText, type CreateResult, type PromptActionDependencies, type SaveResult } from "./handlers";

// Las dependencias se resuelven de forma perezosa: si falta configuración, el
// error se convierte en un resultado recuperable dentro del handler.
const deps: PromptActionDependencies = {
  service: getPromptProjectService,
  owner: getCurrentOwnerProvider,
};

export async function createProjectAction(input: { baseText: string }): Promise<CreateResult> {
  return handleCreateProject(deps, input);
}

export async function saveTextAction(input: {
  projectId: string;
  content: string;
  source: PromptTextSource;
  expectedRevision: number;
}): Promise<SaveResult> {
  return handleSaveText(deps, input);
}
