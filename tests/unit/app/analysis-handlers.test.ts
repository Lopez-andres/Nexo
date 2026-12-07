import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { ANALYSIS_MESSAGES, handleAnalyzePrompt } from "@/app/prompts/analysis-handlers";
import { NoActiveVersionError, type PromptAnalysisService } from "@/application/prompt-analysis-service";
import { PromptProjectNotFoundError } from "@/domain/errors";
import { PromptAnalyzerError } from "@/domain/ports/prompt-analyzer";
import { InvalidPromptAnalysisError } from "@/domain/prompt-analysis";

const SECRET = "clave-o-prompt-NoDebeAparecer";

const serviceThat = (behaviour: () => Promise<unknown>) => () =>
  ({ analyzeActiveVersion: vi.fn(behaviour) }) as unknown as PromptAnalysisService;

describe("Acción «Analizar prompt» (SPEC-AI-001)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("devuelve éxito cuando el análisis se guarda", async () => {
    const result = await handleAnalyzePrompt(serviceThat(async () => ({ id: "a1" })), { projectId: randomUUID() });
    expect(result).toEqual({ ok: true });
  });

  const failures: [string, unknown, string][] = [
    ["configuración ausente", new PromptAnalyzerError("configuration", `Falta ANTHROPIC_API_KEY ${SECRET}`), "configuration"],
    ["proveedor no disponible", new PromptAnalyzerError("unavailable", `timeout ${SECRET}`), "unavailable"],
    ["respuesta que no es JSON", new PromptAnalyzerError("invalid_response", `no JSON ${SECRET}`), "invalid_response"],
    ["esquema incorrecto", new InvalidPromptAnalysisError("sections[0].status"), "invalid_response"],
    ["proyecto inexistente", new PromptProjectNotFoundError("x"), "not_found"],
    ["proyecto sin versión", new NoActiveVersionError("x"), "no_version"],
    ["fallo de persistencia", new Error(`connect postgresql://u:${SECRET}@db/nexo`), "failure"],
  ];

  it.each(failures)("NEXO-AI-006/007: %s produce un error accionable sin detalles internos", async (_label, error, kind) => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await handleAnalyzePrompt(
      serviceThat(async () => {
        throw error;
      }),
      { projectId: randomUUID() },
    );

    expect(result).toEqual({ ok: false, kind, message: ANALYSIS_MESSAGES[kind as keyof typeof ANALYSIS_MESSAGES] });
    expect(JSON.stringify(result)).not.toContain(SECRET);
    for (const call of errorSpy.mock.calls) expect(call.join(" ")).not.toContain(SECRET);
  });

  it("los mensajes indican cómo recuperarse y que el prompt no se ha perdido", () => {
    expect(ANALYSIS_MESSAGES.configuration).toMatch(/ANTHROPIC_API_KEY/);
    expect(ANALYSIS_MESSAGES.configuration).toMatch(/ANTHROPIC_MODEL/);
    expect(ANALYSIS_MESSAGES.unavailable).toMatch(/inténtalo de nuevo/i);
    expect(ANALYSIS_MESSAGES.invalid_response).toMatch(/no se guardó/i);
    expect(ANALYSIS_MESSAGES.invalid_response).toMatch(/reintent/i);
  });

  it("si faltan dependencias de configuración al construir el servicio, el fallo también es recuperable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await handleAnalyzePrompt(
      () => {
        throw new Error("Falta la variable de entorno DATABASE_URL.");
      },
      { projectId: randomUUID() },
    );
    expect(result).toMatchObject({ ok: false, kind: "failure" });
  });

  it("rechaza identificadores que no son texto", async () => {
    const result = await handleAnalyzePrompt(serviceThat(async () => ({})), { projectId: 42 });
    expect(result).toMatchObject({ ok: false, kind: "not_found" });
  });
});
