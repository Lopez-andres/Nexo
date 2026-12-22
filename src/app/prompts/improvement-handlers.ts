import type { PromptImprovementService } from "@/application/prompt-improvement-service";
import { PromptProjectNotFoundError, PromptVersionConflictError } from "@/domain/errors";
import { AiOutputLimitError, AiProviderError } from "@/domain/ports/ai-provider";
import { InvalidPromptImprovementError, type PromptTechnique } from "@/domain/prompt-improvement";

export type ImprovementResult<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly message: string };
export type ImprovementAction = "diagnose" | "recommend" | "apply" | "variants" | "adjust" | "rewrite" | "confirm";

const FAILURE = "No se pudo completar la mejora. Tu versión y el texto escrito siguen disponibles; inténtalo de nuevo.";
const UNAVAILABLE = "El proveedor de IA no respondió. Tu versión y el texto escrito siguen disponibles; inténtalo de nuevo en unos minutos.";
const CONFIGURATION = "El análisis no está configurado en este servidor. Tu versión y el texto escrito siguen disponibles.";
const INVALID = "El proveedor devolvió un resultado con formato no válido. No se guardó ninguna versión; puedes reintentar.";
const TOO_LONG = "La respuesta sería demasiado larga para generarla de una vez. Pide menos variantes o acorta el prompt; tu versión sigue disponible.";
const CONFLICT = "La versión activa cambió mientras trabajabas. Tu propuesta sigue disponible: copia el texto antes de recargar y revisar la versión actual.";

async function run<T>(action: () => Promise<T>): Promise<ImprovementResult<T>> {
  try { return { ok: true, data: await action() }; }
  catch (error) {
    if (error instanceof AiOutputLimitError) return { ok: false, message: TOO_LONG };
    if (error instanceof AiProviderError) return { ok: false, message: error.message.includes("Falta la variable") ? CONFIGURATION : error.retryable ? UNAVAILABLE : error.message.includes("configuración") ? CONFIGURATION : INVALID };
    if (error instanceof InvalidPromptImprovementError) {
      console.error(`[ai] mejora descartada por no cumplir el contrato (${error.reason}).`);
      return { ok: false, message: INVALID };
    }
    if (error instanceof PromptVersionConflictError) return { ok: false, message: CONFLICT };
    if (error instanceof PromptProjectNotFoundError) return { ok: false, message: "El proyecto ya no existe. Tu texto sigue disponible en esta pantalla." };
    const kind = error instanceof Error ? error.name : "unknown";
    console.error(`[ai] operación de mejora falló (${kind}).`);
    return { ok: false, message: FAILURE };
  }
}

export function handleImprovementAction(
  service: () => PromptImprovementService,
  input: { projectId: unknown; action: unknown; techniques?: unknown; count?: unknown; instruction?: unknown; expectedVersionNumber?: unknown; content?: unknown },
): Promise<ImprovementResult<unknown>> {
  if (typeof input.projectId !== "string" || input.projectId.length > 128) return Promise.resolve({ ok: false, message: FAILURE });
  switch (input.action as ImprovementAction) {
    case "diagnose": return run(() => service().diagnose(input.projectId as string));
    case "recommend": return run(() => service().recommendTechniques(input.projectId as string));
    case "apply": {
      if (!Array.isArray(input.techniques) || input.techniques.length < 1 || input.techniques.length > 4) return Promise.resolve({ ok: false, message: FAILURE });
      return run(() => service().applyTechniques(input.projectId as string, input.techniques as PromptTechnique[]));
    }
    case "variants": return run(() => service().generateVariants(input.projectId as string, input.count as number));
    case "adjust": return run(() => service().adjust(input.projectId as string, input.instruction as string));
    case "rewrite": {
      if (typeof input.content !== "string" || !input.content.trim() || input.content.length > 60_000) return Promise.resolve({ ok: false, message: FAILURE });
      return run(() => service().rewriteDraft(input.projectId as string, input.content as string));
    }
    case "confirm": return run(async () => ({ versionNumber: await service().confirm(input.projectId as string, input.expectedVersionNumber as number, input.content as string) }));
    default: return Promise.resolve({ ok: false, message: FAILURE });
  }
}
