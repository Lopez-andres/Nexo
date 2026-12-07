"use server";

import { getCurrentOwnerProvider, getPromptProjectService } from "@/infrastructure/composition";

import {
  handleCreateProject,
  handleSaveVersion,
  type ActionResult,
  type PromptActionDependencies,
} from "./handlers";

// Las dependencias se resuelven de forma perezosa: si falta configuración, el
// error se convierte en un resultado recuperable dentro del handler.
const deps: PromptActionDependencies = {
  service: getPromptProjectService,
  owner: getCurrentOwnerProvider,
};

export async function createProjectAction(input: {
  name: string;
  baseText: string;
}): Promise<ActionResult<{ projectId: string }>> {
  return handleCreateProject(deps, input);
}

export async function saveVersionAction(input: {
  projectId: string;
  fromVersionNumber: number | null;
  content: string;
}): Promise<ActionResult<{ versionNumber: number }>> {
  return handleSaveVersion(deps, input);
}
