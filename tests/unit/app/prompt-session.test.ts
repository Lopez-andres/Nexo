import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AnalysisView } from "@/app/prompts/analysis-view";
import {
  AUTOSAVE_DELAY_MS, hasSectionChange, isAnalysisStale, nextPending, pendingSections, previousAsked, PromptSession,
  type PromptSessionData, type PromptSessionServices,
} from "@/app/prompts/prompt-session";
import { SAVE_FAILURE_MESSAGE, type SavedText, type SaveResult } from "@/app/prompts/handlers";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";
import { pendingDecision } from "@/domain/prompt-draft";
import { MAX_PROMPT_TEXT_LENGTH } from "@/domain/prompt-text";

import { validAnalysisPayload } from "../../support/analysis-fixtures";

const analysisView = (id = "a1", sourceRevision = 1, createdAt = 1): AnalysisView =>
  ({ id, sourceRevision, createdAt, language: "es", sections: parsePromptAnalysisResult(validAnalysisPayload()).sections });

function data(overrides: Partial<PromptSessionData> = {}): PromptSessionData {
  const analysis = overrides.analysis === undefined ? analysisView() : overrides.analysis;
  return {
    projectId: "p1", title: "Resumen", text: { content: "Base", revision: 1, source: "manual" },
    decisions: analysis?.sections.map((section) => pendingDecision(section.key)) ?? [],
    ...overrides, analysis,
  };
}

/** Servicios con una «base» en memoria: guardar sobre una revisión vieja da conflicto. */
function fakeServices(initial: SavedText = { content: "Base", revision: 1, source: "manual" }) {
  const store = { ...initial } as { content: string; revision: number; source: SavedText["source"] };
  const proposal = (content: string) => ({ ok: true as const, data: { content, changeSummary: `Resumen de ${content}` } });
  const outcomes: string[] = [];
  const services = {
    saveText: vi.fn(async (input: Parameters<PromptSessionServices["saveText"]>[0]): Promise<SaveResult> => {
      if (input.expectedRevision !== store.revision) return { ok: false, kind: "conflict", current: { ...store } };
      Object.assign(store, { content: input.content, source: input.source, revision: store.revision + 1 });
      return { ok: true, data: { revision: store.revision } };
    }),
    analyze: vi.fn(async (_projectId: string) => ({ ok: true as const, data: { title: "Título nuevo", analysis: analysisView("a2", store.revision, 2) } })) as unknown as ReturnType<typeof vi.fn<PromptSessionServices["analyze"]>>,
    saveDecision: vi.fn<PromptSessionServices["saveDecision"]>(async () => ({ ok: true, data: undefined })),
    preview: vi.fn<PromptSessionServices["preview"]>(async () => ({ ok: true, data: { markdown: "## Tarea\n\nBorrador", warning: false } })),
    rewrite: vi.fn<PromptSessionServices["rewrite"]>(async () => proposal("Escrito por la IA")),
    adjust: vi.fn<PromptSessionServices["adjust"]>(async () => proposal("Ajustado")),
    track: vi.fn((kind: string) => (outcome: string) => { outcomes.push(`${kind}:${outcome}`); }),
    now: () => 1000,
  };
  return { store, services: services as typeof services & PromptSessionServices, outcomes };
}

/** Responde lo que falta hasta terminar: rol elegido y el resto omitido. */
async function finish(session: PromptSession) {
  session.editDecision({ selectedOptions: ["Editor"] });
  await session.step("next");
  await session.step("skip");
  await session.step("skip");
  await session.step("skip");
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("guardado del texto (SPEC-PROMPT-006)", () => {
  it("NEXO-PROMPT-601: guarda solo al dejar de escribir y una única vez", async () => {
    const { services, store } = fakeServices();
    const session = new PromptSession(data(), services);
    session.edit("Base 2");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
    session.edit("Base 23");
    expect(session.getState().saveState).toBe("pending");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
    expect(services.saveText).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(services.saveText).toHaveBeenCalledExactlyOnceWith({ projectId: "p1", content: "Base 23", source: "manual", expectedRevision: 1 });
    expect(session.getState()).toMatchObject({ saveState: "saved", revision: 2 });
    expect(store.content).toBe("Base 23");
  });

  it("NEXO-PROMPT-602: al salir guarda sin esperar y lo escrito durante un guardado también llega", async () => {
    const { services, store } = fakeServices();
    let release = () => {};
    const save = services.saveText.getMockImplementation()!;
    services.saveText.mockImplementationOnce(async (input) => { await new Promise<void>((resolve) => { release = resolve; }); return save(input); });
    const session = new PromptSession(data(), services);
    session.edit("Uno");
    session.leave();
    session.edit("Uno y dos");
    release();
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
    expect(store).toMatchObject({ content: "Uno y dos", revision: 3 });
    expect(session.hasUnsavedText()).toBe(false);
  });

  it("volver al texto guardado no guarda nada", async () => {
    const { services } = fakeServices();
    const session = new PromptSession(data(), services);
    session.edit("Otro");
    session.edit("Base");
    await vi.runAllTimersAsync();
    expect(session.getState().saveState).toBe("saved");
    expect(services.saveText).not.toHaveBeenCalled();
  });

  it("un texto vacío o demasiado largo no se guarda y se avisa", async () => {
    const { services } = fakeServices();
    const session = new PromptSession(data(), services);
    session.edit("  \n");
    expect(await session.flush()).toBe(false);
    expect(session.getState()).toMatchObject({ saveState: "empty", text: "  \n" });
    session.edit("x".repeat(MAX_PROMPT_TEXT_LENGTH + 1));
    expect(await session.flush()).toBe(false);
    expect(session.getState().saveState).toBe("error");
    expect(services.saveText).not.toHaveBeenCalled();
    session.edit("Válido");
    expect(await session.flush()).toBe(true);
    expect(session.getState()).toMatchObject({ saveState: "saved", saveError: null });
  });

  it("NEXO-PROMPT-604: si el guardado falla el texto sigue y se puede reintentar", async () => {
    const { services, store } = fakeServices();
    services.saveText.mockRejectedValueOnce(new Error("red"));
    const session = new PromptSession(data(), services);
    session.edit("Importante");
    expect(await session.flush()).toBe(false);
    expect(session.getState()).toMatchObject({ text: "Importante", saveState: "error", saveError: SAVE_FAILURE_MESSAGE });
    expect(await session.flush()).toBe(true);
    expect(store.content).toBe("Importante");
  });

  it.each([["keep", "El mío", "El mío", 3], ["load", "El de otra pestaña", "El de otra pestaña", 2]] as const)(
    "NEXO-PROMPT-605: ante un conflicto no sobrescribe; con «%s» sigue con un solo texto", async (choice, text, stored, revision) => {
      const { services, store } = fakeServices();
      Object.assign(store, { content: "El de otra pestaña", revision: 2 });
      const session = new PromptSession(data(), services);
      session.edit("El mío");
      expect(await session.flush()).toBe(false);
      expect(session.getState()).toMatchObject({ saveState: "conflict", text: "El mío", remote: { content: "El de otra pestaña" } });
      expect(store.content).toBe("El de otra pestaña");

      // Seguir escribiendo no guarda hasta elegir.
      session.edit("El mío");
      await vi.runAllTimersAsync();
      expect(services.saveText).toHaveBeenCalledOnce();
      await session.resolveConflict(choice);
      expect(session.getState()).toMatchObject({ text, saveState: "saved", remote: null, revision });
      expect(store).toMatchObject({ content: stored, revision });
    });

  it("si la otra pestaña guardó lo mismo no pregunta nada", async () => {
    const { services, store } = fakeServices();
    Object.assign(store, { content: "Igual", revision: 2 });
    const session = new PromptSession(data(), services);
    session.edit("Igual");
    expect(await session.flush()).toBe(true);
    expect(session.getState()).toMatchObject({ saveState: "saved", revision: 2 });
  });

  it("toma lo más nuevo del servidor solo si no hay nada sin guardar", () => {
    const { services } = fakeServices();
    const session = new PromptSession(data(), services);
    session.hydrate(data({ text: { content: "Más nuevo", revision: 3, source: "manual" } }));
    expect(session.getState()).toMatchObject({ text: "Más nuevo", revision: 3 });
    session.hydrate(data({ text: { content: "Copia vieja", revision: 2, source: "manual" } }));
    expect(session.getState().text).toBe("Más nuevo");
    session.edit("Escribiendo");
    session.hydrate(data({ text: { content: "Otro", revision: 4, source: "manual" } }));
    expect(session.getState().text).toBe("Escribiendo");
  });
});

describe("preguntas por sección", () => {
  it("avanza por lo que falta, guarda cada respuesta y vuelve atrás", async () => {
    const { services } = fakeServices();
    const session = new PromptSession(data(), services);
    expect(pendingSections(session.getState())).toEqual(["role", "audience", "context", "examples"]);
    expect(session.getState().activeKey).toBe("role");

    session.editDecision({ selectedOptions: ["Editor"], customText: "  con experiencia en prensa " });
    await session.step("next");
    expect(services.saveDecision).toHaveBeenLastCalledWith("p1", "a1", { sectionKey: "role", state: "answered", selectedOptions: ["Editor"], customText: "con experiencia en prensa", editedText: null });
    expect(session.getState()).toMatchObject({ activeKey: "audience", lastResolved: "role" });
    expect(previousAsked(session.getState(), "audience")).toBe("role");

    // Sin elegir nada, la sección se omite.
    await session.step("next");
    expect(services.saveDecision.mock.lastCall![2]).toMatchObject({ sectionKey: "audience", state: "omitted" });
    session.goTo("examples");
    expect(nextPending(session.getState(), "examples")).toBe("context");
  });

  it("si la respuesta no se guarda, se queda en el mismo paso con lo elegido", async () => {
    const { services } = fakeServices();
    services.saveDecision.mockRejectedValueOnce(new Error("red"));
    const session = new PromptSession(data(), services);
    session.editDecision({ selectedOptions: ["Editor"] });
    await session.step("next");
    expect(session.getState()).toMatchObject({ activeKey: "role", stepping: false, panelMessage: { kind: "error" } });
    expect(session.getState().decisions[0]!.selectedOptions).toEqual(["Editor"]);
  });

  it("un doble clic no salta dos pasos", async () => {
    const { services } = fakeServices();
    const session = new PromptSession(data(), services);
    await Promise.all([session.step("skip"), session.step("skip")]);
    expect(services.saveDecision).toHaveBeenCalledOnce();
    expect(session.getState().activeKey).toBe("audience");
  });

  it("pasar por una sección ya omitida sin tocarla no la cambia", async () => {
    const { services } = fakeServices();
    const session = new PromptSession(data(), services);
    await session.step("skip");
    session.goTo("role");
    await session.step("next");
    expect(services.saveDecision).toHaveBeenCalledOnce();
    expect(session.getState().savedDecisions[0]!.state).toBe("omitted");
  });
});

describe("llamadas a la IA", () => {
  it("NEXO-PROMPT-603: Terminar escribe y guarda el prompt; Deshacer devuelve el texto anterior", async () => {
    const { services, store, outcomes } = fakeServices();
    const session = new PromptSession(data(), services);
    session.edit("Base editada a mano");
    await finish(session);

    // Antes de escribir se guardó lo que se veía, y las secciones detectadas quedaron confirmadas.
    expect(services.saveText.mock.calls.map(([input]) => [input.content, input.source])).toEqual([["Base editada a mano", "manual"], ["Escrito por la IA", "guided"]]);
    expect(session.getState().savedDecisions.map((decision) => decision.state)).toEqual(["answered", "confirmed", "omitted", "omitted", "confirmed", "confirmed", "omitted"]);
    expect(services.rewrite).toHaveBeenCalledWith("p1", "## Tarea\n\nBorrador");
    expect(session.getState()).toMatchObject({ text: "Escrito por la IA", finished: true, saveState: "saved", changeSummary: "Resumen de Escrito por la IA", operation: null });
    expect(outcomes).toEqual(["write:ok"]);

    await session.undoLastChange();
    expect(session.getState()).toMatchObject({ text: "Base editada a mano", finished: false, undo: { text: "Escrito por la IA", finished: true }, saveState: "saved" });
    expect(store.content).toBe("Base editada a mano");
  });

  it("NEXO-PROMPT-603: deshacer no pierde lo que se escribió después del cambio de la IA", async () => {
    const { services, store } = fakeServices();
    const session = new PromptSession(data(), services);
    session.setAdjustment("Más corto");
    await session.adjust();
    session.edit("Ajustado y seguido a mano");
    await session.undoLastChange();
    expect(session.getState()).toMatchObject({ text: "Base", saveState: "saved" });
    expect(session.getState().changeSummary).toBe("Volviste al texto anterior.");
    // Deshacer también se puede deshacer.
    await session.undoLastChange();
    expect(session.getState()).toMatchObject({ text: "Ajustado y seguido a mano", saveState: "saved", changeSummary: "Resumen de Ajustado" });
    expect(store.content).toBe("Ajustado y seguido a mano");
  });

  it("Deshacer desaparece al salir", async () => {
    const { services, store } = fakeServices();
    const session = new PromptSession(data(), services);
    session.setAdjustment("Más corto");
    await session.adjust();
    expect(session.getState()).toMatchObject({ text: "Ajustado", adjustment: "", undo: { text: "Base" } });
    session.leave();
    await session.undoLastChange();
    expect(session.getState()).toMatchObject({ text: "Ajustado", undo: null });
    expect(store.content).toBe("Ajustado");
  });

  it("mientras la IA escribe no se puede editar; mientras analiza, sí", async () => {
    const { services } = fakeServices();
    let release = () => {};
    services.adjust.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve({ ok: true, data: { content: "Ajustado", changeSummary: "s" } }); }));
    const session = new PromptSession(data(), services);
    session.setAdjustment("Más corto");
    const running = session.adjust();
    await vi.advanceTimersByTimeAsync(0);
    expect(session.getState().operation).toEqual({ kind: "adjust", startedAt: 1000 });
    session.edit("Pisado");
    session.setAdjustment("Otra");
    await session.adjust();
    expect(services.adjust).toHaveBeenCalledOnce();
    release();
    await running;
    expect(session.getState().text).toBe("Ajustado");

    let releaseAnalysis = () => {};
    services.analyze.mockImplementationOnce(() => new Promise((resolve) => { releaseAnalysis = () => resolve({ ok: true, data: { title: "T", analysis: analysisView("a3", 2, 3) } }); }));
    const analyzing = session.analyze();
    await vi.advanceTimersByTimeAsync(0);
    session.edit("Escrito durante el análisis");
    releaseAnalysis();
    await analyzing;
    await vi.runAllTimersAsync();
    expect(session.getState()).toMatchObject({ text: "Escrito durante el análisis", saveState: "saved", title: "T" });
    expect(isAnalysisStale(session.getState())).toBe(true);
  });

  it("NEXO-PROMPT-604: si la IA falla nada cambia y se puede reintentar", async () => {
    const { services, store, outcomes } = fakeServices();
    services.rewrite.mockResolvedValueOnce({ ok: false, message: "El proveedor no respondió." });
    const session = new PromptSession(data(), services);
    await finish(session);
    expect(session.getState()).toMatchObject({ text: "Base", finished: false, operation: null, sheetMessage: { kind: "error", text: "El proveedor no respondió." } });
    expect(store.revision).toBe(1);
    await session.step("next");
    expect(session.getState()).toMatchObject({ text: "Escrito por la IA", sheetMessage: null });
    expect(outcomes).toEqual(["write:error", "write:ok"]);
  });

  it("con un conflicto sin resolver no llama a la IA", async () => {
    const { services, store } = fakeServices();
    Object.assign(store, { content: "Otra pestaña", revision: 2 });
    const session = new PromptSession(data(), services);
    session.edit("El mío");
    session.setAdjustment("Más corto");
    await session.adjust();
    expect(services.adjust).not.toHaveBeenCalled();
    expect(session.getState()).toMatchObject({ saveState: "conflict", adjustment: "Más corto", sheetMessage: { kind: "error" } });
  });

  it("NEXO-PROMPT-607: tras terminar, cambiar una respuesta pide solo ese cambio sobre el texto editado", async () => {
    const { services, store } = fakeServices();
    const session = new PromptSession(data(), services);
    await finish(session);
    session.edit("Escrito por la IA y corregido a mano");
    session.goTo("role");
    expect(hasSectionChange(session.getState())).toBe(false);
    session.editDecision({ selectedOptions: ["Analista"] });
    expect(hasSectionChange(session.getState())).toBe(true);
    await session.applySection("answer");

    expect(store.revision).toBe(4);
    const instruction = services.adjust.mock.lastCall![1];
    expect(instruction).toContain("Rol");
    expect(instruction).toContain("Analista");
    expect(instruction).not.toContain("Audiencia");
    expect(session.getState()).toMatchObject({ text: "Ajustado", finished: true });
    expect(session.getState().savedDecisions[0]!.selectedOptions).toEqual(["Analista"]);

    // Deshacer también recupera la respuesta anterior.
    await session.undoLastChange();
    expect(session.getState().text).toBe("Escrito por la IA y corregido a mano");
    expect(session.getState().savedDecisions[0]!.selectedOptions).toEqual(["Editor"]);
    await session.undoLastChange();
    expect(session.getState()).toMatchObject({ text: "Ajustado", finished: true });
    expect(session.getState().savedDecisions[0]!.selectedOptions).toEqual(["Analista"]);
  });

  it("volver a analizar empieza las preguntas de nuevo y conserva el texto", async () => {
    const { services } = fakeServices();
    const session = new PromptSession(data(), services);
    await finish(session);
    await session.analyze();
    expect(session.getState()).toMatchObject({ title: "Título nuevo", text: "Escrito por la IA", finished: false, activeKey: "role", undo: null });
    expect(pendingSections(session.getState())).toHaveLength(4);
    expect(isAnalysisStale(session.getState())).toBe(false);
  });

  it("al recargar reconoce un prompt ya terminado", () => {
    const { services } = fakeServices();
    expect(new PromptSession(data({ text: { content: "x", revision: 2, source: "guided" } }), services).getState().finished).toBe(true);
    expect(new PromptSession(data({ text: { content: "x", revision: 2, source: "manual" } }), services).getState().finished).toBe(false);
  });
});

describe("límite de palabras de la respuesta (SPEC-PROMPT-007)", () => {
  const LINE = "Límite de palabras en la respuesta: 200.";

  it("NEXO-PROMPT-701 a 703: escribe, cambia y quita la línea sin llamar a la IA", async () => {
    const { services, store } = fakeServices();
    const session = new PromptSession(data(), services);
    session.setWordLimit(200);
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
    expect(store.content).toBe(`Base\n\n${LINE}`);
    session.setWordLimit(650);
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
    expect(store.content).toBe("Base\n\nLímite de palabras en la respuesta: 650.");
    session.setWordLimit(null);
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
    expect(store.content).toBe("Base");
    expect(services.track).not.toHaveBeenCalled();
  });

  it("NEXO-PROMPT-706: cambiar solo el límite no deja atrás el análisis; cambiar el texto, sí", async () => {
    const { services } = fakeServices();
    const session = new PromptSession(data(), services);
    session.setWordLimit(200);
    await session.flush();
    session.setWordLimit(300);
    await session.flush();
    expect(session.getState()).toMatchObject({ revision: 3, analysis: { sourceRevision: 3 } });
    expect(isAnalysisStale(session.getState())).toBe(false);
    session.edit(`Otra base\n\n${LINE}`);
    await session.flush();
    expect(isAnalysisStale(session.getState())).toBe(true);
    // Ya atrasado, mover el límite no lo disimula.
    session.setWordLimit(400);
    await session.flush();
    expect(isAnalysisStale(session.getState())).toBe(true);
  });

  it("tras terminar, cambiar el límite conserva el estado de terminado", async () => {
    const { services, store } = fakeServices();
    const session = new PromptSession(data(), services);
    await finish(session);
    session.setWordLimit(100);
    await session.flush();
    expect(session.getState().finished).toBe(true);
    expect(store).toMatchObject({ source: "guided", content: "Escrito por la IA\n\nLímite de palabras en la respuesta: 100." });
  });

  it("no hace nada con el texto vacío ni mientras la IA escribe, y respeta el idioma", async () => {
    const { services } = fakeServices();
    const empty = new PromptSession(data({ text: { content: "  ", revision: 1, source: "manual" } }), services);
    empty.setWordLimit(200);
    expect(empty.getState().text).toBe("  ");

    const session = new PromptSession(data({ analysis: { ...analysisView(), language: "en" } }), services);
    let release = () => {};
    services.adjust.mockImplementationOnce(async () => { await new Promise<void>((resolve) => { release = resolve; }); return { ok: false, message: "No" }; });
    session.setAdjustment("Más corto");
    const adjusting = session.adjust();
    session.setWordLimit(200);
    expect(session.getState().text).toBe("Base");
    await vi.advanceTimersByTimeAsync(0);
    release();
    await adjusting;
    session.setWordLimit(200);
    expect(session.getState().text).toBe("Base\n\nWord limit for the response: 200.");
  });
});
