import { NoActiveVersionError, type PromptAnalysisService } from "@/application/prompt-analysis-service";
import { PromptProjectNotFoundError } from "@/domain/errors";
import { PromptAnalyzerError } from "@/domain/ports/prompt-analyzer";
import { InvalidPromptAnalysisError } from "@/domain/prompt-analysis";

/**
 * Lógica de la acción «Analizar prompt» (SPEC-AI-001), independiente de
 * Next.js. Traduce cada fallo a un mensaje accionable sin detalles internos.
 */
export type AnalysisFailureKind =
  | "configuration"
  | "unavailable"
  | "invalid_response"
  | "not_found"
  | "no_version"
  | "failure";

export type AnalyzeResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly kind: AnalysisFailureKind; readonly message: string };

export const ANALYSIS_MESSAGES: Record<AnalysisFailureKind, string> = {
  configuration:
    "El análisis no está configurado en este servidor. En el .env define ANTHROPIC_API_KEY y ANTHROPIC_MODEL, o AI_PROVIDER=claude-code con Claude Code instalado y con sesión iniciada; luego reinícialo. Tu prompt no ha cambiado.",
  unavailable:
    "El proveedor de IA no respondió. Tu prompt no ha cambiado: inténtalo de nuevo en unos minutos.",
  invalid_response:
    "El proveedor devolvió un análisis con un formato no válido, así que no se guardó. Tu prompt no ha cambiado: puedes reintentar.",
  not_found: "El proyecto ya no existe. Copia tu texto antes de salir de esta pantalla.",
  no_version: "Guarda una versión antes de analizar el prompt.",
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
    await service().analyzeActiveVersion(input.projectId);
    return { ok: true };
  } catch (error) {
    if (error instanceof PromptAnalyzerError) return failure(error.kind);
    if (error instanceof InvalidPromptAnalysisError) {
      // Solo la ruta del fallo de esquema; nunca el contenido recibido.
      console.error(`[ai] análisis descartado por no cumplir el contrato (${error.reason}).`);
      return failure("invalid_response");
    }
    if (error instanceof PromptProjectNotFoundError) return failure("not_found");
    if (error instanceof NoActiveVersionError) return failure("no_version");
    const kind = error instanceof Error ? error.name : "unknown";
    console.error(`[ai] analizar prompt falló (${kind}).`);
    return failure("failure");
  }
}
