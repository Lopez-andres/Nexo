import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PromptProjectNotFoundError } from "@/domain/errors";
import type { PromptSectionKey } from "@/domain/prompt-analysis";
import { getPromptAnalysisService, getPromptProjectService, getPromptDraftService } from "@/infrastructure/composition";

import { PromptStudio, type AnalysisView, type VersionView } from "./studio";

export const metadata: Metadata = { title: "Proyecto de prompt · Nexo" };

// Siempre se lee de la base: recargar la ruta recupera el estado guardado.
export const dynamic = "force-dynamic";

const SECTION_LABELS: Record<PromptSectionKey, string> = {
  role: "Rol",
  task: "Tarea",
  audience: "Audiencia",
  context: "Contexto",
  tone: "Tono",
  format: "Formato",
  examples: "Ejemplos",
};

const PROVIDER_LABELS: Record<string, string> = { anthropic: "Anthropic" };

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" });

export default async function PromptProjectPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ projectId: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId } = await params;
  const { analizar } = await searchParams;

  let workspace;
  try {
    workspace = await getPromptProjectService().getWorkspace(projectId);
  } catch (error) {
    if (error instanceof PromptProjectNotFoundError) notFound();
    // Cualquier otro fallo lo muestra `error.tsx` como error recuperable.
    throw error;
  }

  // Último análisis persistido (NEXO-AI-009). Leerlo no requiere configuración de IA.
  const latest = await getPromptAnalysisService().getLatestAnalysis(projectId);
  const draftWorkspace = await getPromptDraftService().getWorkspace(projectId);
  const analysis: AnalysisView | null = latest && {
    sourceVersionNumber:
      workspace.versions.find((version) => version.id === latest.sourceVersionId)?.number ?? null,
    providerLabel: PROVIDER_LABELS[latest.providerType] ?? latest.providerType,
    model: latest.model,
    createdAtIso: latest.createdAt.toISOString(),
    createdAtLabel: dateFormat.format(latest.createdAt),
    sections: latest.sections.map((section) => ({
      key: section.key,
      label: SECTION_LABELS[section.key],
      status: section.status,
      text: section.text,
      question: section.question,
      options: section.options,
    })),
  };

  const versions: VersionView[] = workspace.versions.map((version) => ({
    number: version.number,
    source: version.source,
    content: version.content,
    // Se formatea en el servidor para que cliente y servidor rendericen lo mismo.
    createdAtIso: version.createdAt.toISOString(),
    createdAtLabel: dateFormat.format(version.createdAt),
  }));

  return (
    <PromptStudio
      // Un análisis nuevo reinicia el estudio; una versión nueva no (conserva avisos y pestaña).
      key={latest?.id ?? "sin-analisis"}
      projectId={workspace.project.id}
      projectName={workspace.project.name}
      baseText={workspace.project.baseText}
      versions={versions}
      analysis={analysis}
      draft={draftWorkspace && {
        analysisId: draftWorkspace.analysis.id,
        decisions: draftWorkspace.decisions,
        settings: draftWorkspace.settings,
        stale: draftWorkspace.stale,
        activeVersionNumber: draftWorkspace.activeVersionNumber,
      }}
      autoAnalyze={analizar === "1"}
    />
  );
}
