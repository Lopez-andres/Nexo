import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PromptProjectNotFoundError } from "@/domain/errors";
import { getPromptDraftService, getPromptProjectService } from "@/infrastructure/composition";

import { requirePageAccess } from "../../page-access";
import { toAnalysisView } from "../analysis-view";
import { PromptStudio } from "./studio";

export const metadata: Metadata = { title: "Tu prompt · Nexo" };

// Siempre se lee de la base: recargar la ruta recupera lo guardado.
export const dynamic = "force-dynamic";

export default async function PromptPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ projectId: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId } = await params;
  await requirePageAccess(`/prompts/${projectId}`);
  const { analizar } = await searchParams;

  let current;
  let workspace;
  try {
    current = await getPromptProjectService().getProject(projectId);
    // Último análisis con sus respuestas (NEXO-AI-009). Leerlo no requiere configuración de IA.
    workspace = await getPromptDraftService().getWorkspace(projectId);
  } catch (error) {
    if (error instanceof PromptProjectNotFoundError) notFound();
    // Cualquier otro fallo lo muestra `error.tsx` como error recuperable.
    throw error;
  }

  const { project, text } = current;
  return (
    <PromptStudio
      key={project.id}
      autoAnalyze={analizar === "1"}
      data={{
        projectId: project.id,
        title: project.name,
        text: { content: text.content, revision: text.revision, source: text.source },
        analysis: workspace && toAnalysisView(workspace.analysis),
        decisions: workspace?.decisions ?? [],
      }}
    />
  );
}
