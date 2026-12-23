import type { Metadata } from "next";

import { getCurrentOwnerProvider, getPromptProjectService } from "@/infrastructure/composition";

import { PromptStart, type RecentProjectView } from "./prompt-start";

export const metadata: Metadata = { title: "Creador de prompts · Nexo" };

// La lista de recientes se lee de la base en cada visita.
export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" });

async function loadRecent(): Promise<RecentProjectView[]> {
  try {
    const ownerId = await getCurrentOwnerProvider().getCurrentOwnerId();
    const recent = await getPromptProjectService().listRecentProjects(ownerId, 5);
    return recent.map((item) => ({
      id: item.project.id,
      name: item.project.name,
      versionCount: item.versionCount,
      lastActivityIso: item.lastActivityAt.toISOString(),
      lastActivityLabel: dateFormat.format(item.lastActivityAt),
    }));
  } catch {
    // Sin base de datos la entrada sigue funcionando; crear mostrará el error.
    return [];
  }
}

/** Entrada de Prompts (NEXO-UI-002 y 003). */
export default async function PromptsPage() {
  return <PromptStart recent={await loadRecent()} />;
}
