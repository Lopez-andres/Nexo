import { readFile, writeFile } from "node:fs/promises";
import { loadEnvFile } from "node:process";

import { PromptTitleService, type TitleProposal } from "@/application/prompt-title-service";

/**
 * Pone título a los prompts creados antes de SPEC-PROMPT-006. Es una operación
 * de una sola vez: no se ejecuta en pruebas ni al arrancar.
 *
 *   node scripts/run.mjs scripts/title-existing-prompts.ts propose <archivo.json>
 *   node scripts/run.mjs scripts/title-existing-prompts.ts apply <archivo.json>
 *
 * `propose` hace una llamada a la IA y escribe las propuestas para revisarlas;
 * `apply` las guarda. El archivo contiene títulos de prompts: no va en el repositorio.
 */
export async function main([action, file]: string[]): Promise<void> {
  if ((action !== "propose" && action !== "apply") || !file) throw new Error("Uso: propose <archivo.json> | apply <archivo.json>");
  loadEnvFile(".env");
  const { getCurrentOwnerProvider, getPromptTitleService } = await import("@/infrastructure/composition");
  const service: PromptTitleService = getPromptTitleService();

  if (action === "propose") {
    const proposals = await service.propose(await getCurrentOwnerProvider().getCurrentOwnerId());
    await writeFile(file, JSON.stringify(proposals, null, 2), { mode: 0o600 });
    for (const { current, proposed } of proposals) console.log(`${current}\n  → ${proposed ?? "(se conserva)"}`);
    return;
  }
  const proposals = JSON.parse(await readFile(file, "utf8")) as TitleProposal[];
  console.log(`${await service.apply(proposals)} de ${proposals.length} títulos guardados.`);
}
