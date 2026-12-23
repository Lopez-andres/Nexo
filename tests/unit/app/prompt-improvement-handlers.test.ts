import { describe, expect, it, vi } from "vitest";
import { handleImprovementAction } from "@/app/prompts/improvement-handlers";
import type { PromptImprovementService } from "@/application/prompt-improvement-service";
import { AiOutputLimitError, AiProviderError } from "@/domain/ports/ai-provider";
import { PromptProjectNotFoundError } from "@/domain/errors";

describe("acciones de mejora de prompt", () => {
  it("NEXO-PROMPT-511: rechaza acciones o selecciones fuera del contrato", async () => {
    const service = { diagnose: vi.fn() } as unknown as PromptImprovementService;
    const getService = () => service;
    expect(await handleImprovementAction(getService, { projectId: "p", action: "score" })).toMatchObject({ ok: false });
    expect(await handleImprovementAction(getService, { projectId: "p", action: "apply", techniques: [] })).toMatchObject({ ok: false });
    expect(service.diagnose).not.toHaveBeenCalled();
  });

  it("NEXO-PROMPT-509: convierte errores de proveedor en mensajes recuperables", async () => {
    const service = { diagnose: vi.fn().mockRejectedValue(new AiProviderError("anthropic", true, "internal")) } as unknown as PromptImprovementService;
    expect(await handleImprovementAction(() => service, { projectId: "p", action: "diagnose" })).toMatchObject({ ok: false, message: expect.stringContaining("inténtalo de nuevo") });
  });

  it("NEXO-PROMPT-604: si el prompt ya no existe pide copiar el texto; ninguna acción guarda", async () => {
    const service = { adjust: vi.fn().mockRejectedValue(new PromptProjectNotFoundError("p")) } as unknown as PromptImprovementService;
    expect(await handleImprovementAction(() => service, { projectId: "p", action: "adjust", instruction: "Más corto" }))
      .toMatchObject({ ok: false, message: expect.stringContaining("cópialo antes de salir") });
    expect((await handleImprovementAction(() => service, { projectId: "p", action: "confirm", content: "Propuesta" })).ok).toBe(false);
  });

  it("NEXO-PROMPT-509: explica una respuesta demasiado larga y sugiere menos variantes", async () => {
    const service = { generateVariants: vi.fn().mockRejectedValue(new AiOutputLimitError("anthropic")) } as unknown as PromptImprovementService;
    expect(await handleImprovementAction(() => service, { projectId: "p", action: "variants", count: 5 }))
      .toEqual({ ok: false, message: expect.stringContaining("menos variantes") });
  });

  it("reescribe el borrador solo con un texto válido", async () => {
    const rewriteDraft = vi.fn().mockResolvedValue({ sourceRevision: 2, data: { content: "c", changeSummary: "s" } });
    const service = { rewriteDraft } as unknown as PromptImprovementService;
    expect(await handleImprovementAction(() => service, { projectId: "p", action: "rewrite", content: "## Rol\n\nX" }))
      .toEqual({ ok: true, data: { sourceRevision: 2, data: { content: "c", changeSummary: "s" } } });
    expect((await handleImprovementAction(() => service, { projectId: "p", action: "rewrite", content: " " })).ok).toBe(false);
    expect((await handleImprovementAction(() => service, { projectId: "p", action: "rewrite", content: 5 })).ok).toBe(false);
    expect(rewriteDraft).toHaveBeenCalledTimes(1);
  });
});
