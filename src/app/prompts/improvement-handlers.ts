import type { PromptImprovementService } from "@/application/prompt-improvement-service";
import { PromptProjectNotFoundError } from "@/domain/errors";
import { AiOutputLimitError, AiProviderError } from "@/domain/ports/ai-provider";
import { InvalidPromptImprovementError, type PromptTechnique } from "@/domain/prompt-improvement";

export type ImprovementResult<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly message: string };
export type ImprovementAction = "diagnose" | "recommend" | "apply" | "variants" | "adjust" | "rewrite";

const FAILURE = "No se pudo completar la mejora. Tu prompt no ha cambiado; inténtalo de nuevo.";
const UNAVAILABLE = "El proveedor de IA no respondió. Tu prompt no ha cambiado; inténtalo de nuevo en unos minutos.";
const CONFIGURATION = "La IA no está configurada en este servidor. Tu prompt no ha cambiado.";
const INVALID = "El proveedor devolvió un resultado con formato no válido. Tu prompt no ha cambiado; puedes reintentar.";
const TOO_LONG = "La respuesta sería demasiado larga para generarla de una vez. Pide menos variantes o acorta el prompt; tu texto no ha cambiado.";

async function run<T>(action: () => Promise<T>): Promise<ImprovementResult<T>> {
  try { return { ok: true, data: await action() }; }
  catch (error) {
    if (error instanceof AiOutputLimitError) return { ok: false, message: TOO_LONG };
    if (error instanceof AiProviderError) return { ok: false, message: error.message.includes("Falta la variable") ? CONFIGURATION : error.retryable ? UNAVAILABLE : error.message.includes("configuración") ? CONFIGURATION : INVALID };
    if (error instanceof InvalidPromptImprovementError) {
      console.error(`[ai] mejora descartada por no cumplir el contrato (${error.reason}).`);
      return { ok: false, message: INVALID };
    }
    if (error instanceof PromptProjectNotFoundError) return { ok: false, message: "Este prompt ya no existe. Tu texto sigue en esta pantalla: cópialo antes de salir." };
    const kind = error instanceof Error ? error.name : "unknown";
    console.error(`[ai] operación de mejora falló (${kind}).`);
    return { ok: false, message: FAILURE };
  }
}

export function handleImprovementAction(
  service: () => PromptImprovementService,
  input: { projectId: unknown; action: unknown; techniques?: unknown; count?: unknown; instruction?: unknown; content?: unknown },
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
    default: return Promise.resolve({ ok: false, message: FAILURE });
  }
}
