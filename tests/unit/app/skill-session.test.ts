import { describe, expect, it, vi } from "vitest";

import { summarizeAnswers } from "@/app/skills/skill-labels";
import {
  EMPTY_IDEA, NETWORK_FAILURE, SKILL_STEPS, SkillSession, hasUnsavedSkill, nextStep, previousStep, shownTool, skillFile, staleReason, stepState,
  type SkillSessionServices,
} from "@/app/skills/skill-session";
import { parseShapedSkill, parseSkillAnalysis } from "@/domain/skill-analysis";

import { validShapedSkillPayload, validSkillAnalysisPayload } from "../../support/ai-payloads";

function setup() {
  const outcomes: string[] = [];
  const services = {
    analyze: vi.fn<SkillSessionServices["analyze"]>(async () => ({ ok: true, data: parseSkillAnalysis(validSkillAnalysisPayload()) })),
    describe: vi.fn<SkillSessionServices["describe"]>(async () => ({ ok: true, data: ["Otra descripción."] })),
    shape: vi.fn<SkillSessionServices["shape"]>(async (input) => ({ ok: true, data: parseShapedSkill(validShapedSkillPayload(), input, input.target) })),
    track: vi.fn((kind: string) => (outcome: string) => { outcomes.push(`${kind}:${outcome}`); }),
    now: () => 1000,
  };
  const session = new SkillSession(services);
  const state = () => session.getState();
  return { services, session, state, outcomes };
}

async function analyzed() {
  const context = setup();
  context.session.setIdea("Revisar pull requests");
  await context.session.analyze();
  return context;
}

/** Responde lo que falta; los ejemplos se omiten. */
async function answered() {
  const context = await analyzed();
  const { session } = context;
  session.next("next"); // activadores deducidos: se confirman
  session.editAnswer({ selected: ["Leer el diff completo", "Buscar errores de tipos"], text: "Y citar la línea" });
  session.next("next");
  session.editAnswer({ selected: ["Lista por gravedad"] });
  session.next("next");
  session.next("skip");
  session.editAnswer({ selected: ["No cambiar archivos"] });
  session.next("next");
  return context;
}

describe("pasos de una skill", () => {
  it("empieza por lo que falta, confirma lo deducido y salta lo que la idea ya dice", async () => {
    const { session, state } = await analyzed();
    expect(state()).toMatchObject({ started: true, step: "activation", name: "revisar-pull-requests" });
    expect(SKILL_STEPS.map((step) => stepState(state(), step))).toEqual(["detected", "detected", "pending", "pending", "pending", "pending", "done"]);
    session.next("next");
    expect(state()).toMatchObject({ step: "instructions", lastResolved: "activation" });
    expect(state().answers.activation.state).toBe("done");
    // Sin elegir nada, la sección se omite.
    session.next("next");
    expect(state().answers.instructions.state).toBe("omitted");
    session.back();
    expect(state().step).toBe("instructions");
    session.back();
    expect(state().step).toBe("activation");
    expect(previousStep(state(), "activation")).toBeNull();
    session.goTo("constraints");
    expect(nextStep(state(), "constraints")).toBe("outputFormat");
  });

  it("NEXO-SKILL-013: lo marcado y lo escrito sigue al ir y volver, y editar una omitida la recupera", async () => {
    const { session, state } = await answered();
    expect(state().step).toBe("meta");
    session.goTo("instructions");
    expect(state().answers.instructions).toMatchObject({ selected: ["Leer el diff completo", "Buscar errores de tipos"], text: "Y citar la línea", state: "done" });
    session.goTo("examples");
    session.editAnswer({ text: "Un PR con un error" });
    expect(state().answers.examples.state).toBe("pending");
    expect(skillFile(state()).markdown).toContain("# Examples\n\nUn PR con un error");
  });

  it("el archivo sin moldear reúne exactamente las respuestas", async () => {
    const { state } = await answered();
    const { markdown } = skillFile(state());
    expect(markdown).toContain("# Instructions\n\n- Leer el diff completo\n- Buscar errores de tipos\n\nY citar la línea");
    expect(markdown).not.toContain("# Examples");
    expect(summarizeAnswers(state().answers).map((item) => [item.label, item.text])).toEqual([
      ["Activadores definidos", "Al pedir la revisión de un PR."],
      ["Instrucciones definidas", "Leer el diff completo · Buscar errores de tipos · Y citar la línea"],
      ["Formato elegido", "Lista por gravedad"],
      ["Ejemplos: no se incluye", null],
      ["Límites definidos", "No cambiar archivos"],
    ]);
  });

  it("volver a analizar conserva lo respondido y el nombre escrito", async () => {
    const { session, state } = await answered();
    session.setMeta({ name: "mi-nombre" });
    await session.analyze();
    expect(state()).toMatchObject({ name: "mi-nombre", step: "meta" });
    expect(state().answers.instructions.text).toBe("Y citar la línea");
    expect(state().answers.examples.state).toBe("omitted");
  });

  it("a mano: opciones generales y ninguna llamada a la IA", () => {
    const { session, services, state } = setup();
    session.startByHand();
    expect(state()).toMatchObject({ started: true, step: "purpose" });
    expect(state().answers.purpose.options.length).toBeGreaterThanOrEqual(3);
    expect(skillFile(state()).markdown).toBeNull();
    expect(services.track).not.toHaveBeenCalled();
  });
});

describe("moldeado (NEXO-SKILL-015 a 019)", () => {
  it("envía las respuestas sin lo omitido y muestra el archivo moldeado", async () => {
    const { session, services, state, outcomes } = await answered();
    await session.shape();
    expect(services.shape).toHaveBeenCalledWith({
      idea: "Revisar pull requests", target: "claude-code", toolName: "", name: "revisar-pull-requests",
      description: "Revisa pull requests de TypeScript. Úsala cuando se pida revisar un PR.",
      sections: {
        purpose: "Revisar pull requests de TypeScript.", activation: "Al pedir la revisión de un PR.",
        instructions: "- Leer el diff completo\n- Buscar errores de tipos\n\nY citar la línea", outputFormat: "Lista por gravedad", constraints: "No cambiar archivos",
      },
    });
    expect(state()).toMatchObject({ step: "result", operation: null });
    expect(state().answers.purpose.state).toBe("done");
    expect(state().shaped!.changes.map((change) => change.kind)).toEqual(["reordered", "clarified", "added"]);
    const { markdown } = skillFile(state());
    expect(markdown).toContain("1. Lee el diff completo.");
    expect(markdown).not.toContain("# Examples");
    expect(staleReason(state())).toBeNull();
    expect(outcomes).toEqual(["analyze:ok", "shape:ok"]);
  });

  it("crear con secciones sin responder no la da por desactualizada", async () => {
    const { session, state } = await analyzed();
    session.goTo("meta");
    await session.shape();
    expect(state().answers.examples.state).toBe("omitted");
    expect(staleReason(state())).toBeNull();
    session.markDownloaded();
    expect(hasUnsavedSkill(state())).toBe(false);
  });

  it("NEXO-SKILL-017: Deshacer vuelve al archivo de la persona", async () => {
    const { session, state } = await answered();
    const before = skillFile(state()).markdown;
    await session.shape();
    expect(skillFile(state()).markdown).not.toBe(before);
    session.undoShape();
    expect(skillFile(state()).markdown).toBe(before);
    expect(state().shaped).toBeNull();
  });

  it("avisa si después cambian las respuestas o la herramienta, y el archivo sigue siendo el anterior", async () => {
    const { session, state } = await answered();
    await session.shape();
    const shaped = skillFile(state()).markdown;
    session.setTool({ target: "codex" });
    expect(staleReason(state())).toBe("tool");
    expect(shownTool(state()).label).toBe("Claude Code");
    session.setTool({ target: "claude-code" });
    expect(staleReason(state())).toBeNull();
    session.goTo("constraints");
    session.editAnswer({ text: "Otro límite" });
    expect(staleReason(state())).toBe("answers");
    expect(skillFile(state()).markdown).toBe(shaped);
    await session.shape();
    expect(staleReason(state())).toBeNull();
  });

  it("NEXO-SKILL-019: si falla, las respuestas y el archivo sin moldear siguen, y se puede reintentar", async () => {
    const { session, services, state, outcomes } = await answered();
    const before = skillFile(state()).markdown;
    services.shape.mockResolvedValueOnce({ ok: false, message: "Formato no válido." }).mockRejectedValueOnce(new Error("red"));
    await session.shape();
    expect(state()).toMatchObject({ shaped: null, step: "meta", sheetMessage: { kind: "error", text: "Formato no válido." } });
    await session.shape();
    expect(state().sheetMessage).toEqual({ kind: "error", text: NETWORK_FAILURE });
    expect(skillFile(state()).markdown).toBe(before);
    await session.shape();
    expect(state().sheetMessage).toBeNull();
    expect(outcomes).toEqual(["analyze:ok", "shape:error", "shape:error", "shape:ok"]);
  });

  it("no llama a la IA sin nada que moldear ni sin idea que analizar", async () => {
    const { session, services, state } = setup();
    await session.analyze();
    expect(state()).toMatchObject({ started: false, panelMessage: { text: EMPTY_IDEA } });
    session.startByHand();
    await session.shape();
    expect(state().sheetMessage?.kind).toBe("error");
    await session.describe(3);
    expect(state().panelMessage?.kind).toBe("error");
    expect(services.track).not.toHaveBeenCalled();
  });

  it("durante el moldeado no se editan las respuestas y un doble clic no repite la llamada", async () => {
    const { session, services, state } = await answered();
    let release = () => {};
    const shape = services.shape.getMockImplementation()!;
    services.shape.mockImplementationOnce(async (input) => { await new Promise<void>((resolve) => { release = resolve; }); return shape(input); });
    const running = session.shape();
    await session.shape();
    session.setMeta({ name: "otro" });
    session.setTool({ target: "codex" });
    session.goTo("purpose");
    session.editAnswer({ text: "x" });
    expect(state()).toMatchObject({ step: "meta", name: "revisar-pull-requests", target: "claude-code", operation: { kind: "shape", startedAt: 1000 } });
    release();
    await running;
    expect(services.shape).toHaveBeenCalledOnce();
    expect(staleReason(state())).toBeNull();
  });

  it("empezar de nuevo descarta el resultado de una llamada en curso", async () => {
    const { session, services, state } = setup();
    let release = () => {};
    services.analyze.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve({ ok: true, data: parseSkillAnalysis(validSkillAnalysisPayload()) }); }));
    session.setTool({ target: "codex" });
    session.setIdea("Idea");
    const running = session.analyze();
    session.restart();
    release();
    await running;
    expect(state()).toMatchObject({ started: false, idea: "", target: "codex", operation: null, name: "" });
  });
});

describe("nada se guarda (NEXO-SKILL-011)", () => {
  it("avisa antes de cerrar solo si hay algo sin descargar", async () => {
    const { session, state } = setup();
    expect(hasUnsavedSkill(state())).toBe(false);
    session.setTool({ target: "gemini" });
    session.startByHand();
    expect(hasUnsavedSkill(state())).toBe(false);
    session.setIdea("Una idea");
    expect(hasUnsavedSkill(state())).toBe(true);
    await session.analyze();
    session.markDownloaded();
    expect(hasUnsavedSkill(state())).toBe(false);
    await session.shape();
    expect(hasUnsavedSkill(state())).toBe(true);
    session.markDownloaded();
    session.setMeta({ description: "Otra." });
    expect(hasUnsavedSkill(state())).toBe(true);
    session.restart();
    expect(hasUnsavedSkill(state())).toBe(false);
  });

  it("NEXO-SKILL-007: las descripciones no reemplazan la actual hasta elegir una", async () => {
    const { session, state } = await analyzed();
    const current = state().description;
    await session.describe(1);
    expect(state()).toMatchObject({ variants: ["Otra descripción."], description: current });
    session.useVariant("Otra descripción.");
    expect(state()).toMatchObject({ variants: null, description: "Otra descripción." });
    await session.describe(1);
    session.discardVariants();
    expect(state().variants).toBeNull();
  });
});
