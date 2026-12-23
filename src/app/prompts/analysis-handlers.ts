import type { PromptAnalysisService } from "@/application/prompt-analysis-service";
import { PromptProjectNotFoundError } from "@/domain/errors";
import { PromptAnalyzerError } from "@/domain/ports/prompt-analyzer";
import { InvalidPromptAnalysisError } from "@/domain/prompt-analysis";

import { toAnalysisView, type AnalysisView } from "./analysis-view";

/**
 * Lógica de la acción «Analizar prompt» (SPEC-AI-001), independiente de
 * Next.js. Traduce cada fallo a un mensaje accionable sin detalles internos.
 */
export type AnalysisFailureKind =
  | "configuration"
  | "unavailable"
  | "invalid_response"
  | "not_found"
  | "failure";

export type AnalyzeResult =
  | { readonly ok: true; readonly data: { readonly title: string; readonly analysis: AnalysisView } }
  | { readonly ok: false; readonly kind: AnalysisFailureKind; readonly message: string };

export const ANALYSIS_MESSAGES: Record<AnalysisFailureKind, string> = {
  configuration:
    "El análisis no está configurado en este servidor. En el .env define ANTHROPIC_API_KEY y ANTHROPIC_MODEL, o AI_PROVIDER=claude-code con Claude Code instalado y con sesión iniciada; luego reinícialo. Tu prompt no ha cambiado.",
  unavailable:
    "El proveedor de IA no respondió. Tu prompt no ha cambiado: inténtalo de nuevo en unos minutos.",
  invalid_response:
    "El proveedor devolvió un análisis con un formato no válido, así que no se guardó. Tu prompt no ha cambiado: puedes reintentar.",
  not_found: "Este prompt ya no existe. Copia tu texto antes de salir de esta pantalla.",
  failure: "No se pudo completar el análisis. Tu prompt no ha cambiado: inténtalo de nuevo.",
};

function failure(kind: AnalysisFailureKind): AnalyzeResult {
  return { ok: false, kind, message: ANALYSIS_MESSAGES[kind] };
}

export async function handleAnalyzePrompt(
  service: () => PromptAnalysisService,
  input: { projectId: unknown },
): Promise<AnalyzeResult> {
  if (typeof input.projectId !== "string") return failure("not_found");

  try {
    const { analysis, title } = await service().analyze(input.projectId);
    return { ok: true, data: { title, analysis: toAnalysisView(analysis) } };
  } catch (error) {
    if (error instanceof PromptAnalyzerError) return failure(error.kind);
    if (error instanceof InvalidPromptAnalysisError) {
      // Solo la ruta del fallo de esquema; nunca el contenido recibido.
      console.error(`[ai] análisis descartado por no cumplir el contrato (${error.reason}).`);
      return failure("invalid_response");
    }
    if (error instanceof PromptProjectNotFoundError) return failure("not_found");
    const kind = error instanceof Error ? error.name : "unknown";
    console.error(`[ai] analizar prompt falló (${kind}).`);
    return failure("failure");
  }
}
