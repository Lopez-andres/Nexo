import type { Metadata } from "next";

import { getCurrentOwnerProvider, getPromptProjectService } from "@/infrastructure/composition";

import { requirePageAccess } from "../page-access";
import { groupByDay, type HistoryGroup } from "./history-groups";
import { PromptStart } from "./prompt-start";

export const metadata: Metadata = { title: "Creador de prompts · Nexo" };

// El historial se lee de la base en cada visita.
export const dynamic = "force-dynamic";

async function loadHistory(): Promise<HistoryGroup[]> {
  try {
    const ownerId = await getCurrentOwnerProvider().getCurrentOwnerId();
    // La fecha se calcula en el servidor para que servidor y navegador muestren lo mismo.
    return groupByDay(await getPromptProjectService().listRecentProjects(ownerId), new Date());
  } catch {
    // Sin base de datos la entrada sigue funcionando; crear mostrará el error.
    return [];
  }
}

/** Entrada de Prompts (NEXO-UI-002 y 017). */
export default async function PromptsPage() {
  await requirePageAccess("/prompts");
  return <PromptStart history={await loadHistory()} />;
}
