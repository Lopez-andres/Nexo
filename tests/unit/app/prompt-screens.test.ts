import { describe, expect, it } from "vitest";

import { SHORTCUTS, withShortcut } from "@/app/prompts/adjust-shortcuts";
import { groupByDay } from "@/app/prompts/history-groups";
import { sectionState, summarizeDecisions } from "@/app/prompts/section-labels";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";
import { pendingDecision } from "@/domain/prompt-draft";
import { MAX_ADJUSTMENT_LENGTH } from "@/domain/prompt-improvement";

import { validAnalysisPayload } from "../../support/analysis-fixtures";

const prompt = (id: string, updatedAt: Date) => ({ id, name: `Prompt ${id}`, updatedAt });

describe("NEXO-UI-017: historial por fecha", () => {
  it("agrupa en Hoy, Ayer y fecha, sin hora, y conserva el orden", () => {
    const now = new Date(2026, 11, 23, 0, 30);
    expect(groupByDay([
      prompt("a", new Date(2026, 11, 23, 0, 10)),
      prompt("b", new Date(2026, 11, 22, 23, 59)),
      prompt("c", new Date(2026, 11, 22, 0, 0)),
      prompt("d", new Date(2026, 11, 21, 15, 0)),
      prompt("e", new Date(2025, 11, 23, 0, 10)),
    ], now).map((group) => [group.label, group.items.map((item) => item.title)])).toEqual([
      ["Hoy", ["Prompt a"]],
      ["Ayer", ["Prompt b", "Prompt c"]],
      ["21 dic 2026", ["Prompt d"]],
      ["23 dic 2025", ["Prompt e"]],
    ]);
  });

  it("«Ayer» cruza el cambio de mes y de año", () => {
    expect(groupByDay([prompt("a", new Date(2026, 11, 31, 8))], new Date(2027, 0, 1, 9))[0]!.label).toBe("Ayer");
    expect(groupByDay([], new Date())).toEqual([]);
  });
});

describe("resumen y estado de las secciones", () => {
  const { sections } = parsePromptAnalysisResult(validAnalysisPayload());
  const decisions = sections.map((section) => pendingDecision(section.key));

  it("NEXO-UI-018: cada sección tiene un estado distinto según lo decidido", () => {
    expect(sectionState(undefined, undefined)).toBe("idle");
    expect(sectionState(sections[0], decisions[0])).toBe("pending");
    expect(sectionState(sections[1], decisions[1])).toBe("detected");
    expect(sectionState(sections[1], { ...decisions[1]!, state: "confirmed" })).toBe("done");
    expect(sectionState(sections[0], { ...decisions[0]!, state: "omitted" })).toBe("omitted");
  });

  it("NEXO-UI-022: el resumen dice qué se decidió con su texto", () => {
    const taken = decisions.map((decision) => decision.sectionKey === "role"
      ? { ...decision, state: "answered" as const, selectedOptions: ["Editor"], customText: "de prensa" }
      : decision.sectionKey === "task" ? { ...decision, state: "confirmed" as const }
        : decision.sectionKey === "examples" ? { ...decision, state: "omitted" as const } : decision);
    expect(summarizeDecisions(sections, taken)).toEqual([
      { id: "role", label: "Rol establecido", text: "Editor · de prensa" },
      { id: "task", label: "Tarea definida", text: "Resumir el artículo en tres viñetas." },
      { id: "examples", label: "Ejemplos: no se incluye", text: null },
    ]);
  });
});

describe("atajos de «Ajuste libre»", () => {
  it("rellenan el campo sin borrar lo escrito", () => {
    const [shorter, longer] = SHORTCUTS;
    expect(SHORTCUTS.map((item) => item.label)).toEqual(["Más corto", "Más detallado", "Otro tono", "Otro formato", "Agregar un ejemplo"]);
    expect(withShortcut("  ", shorter.text)).toBe(shorter.text);
    expect(withShortcut(shorter.text, longer.text)).toBe(longer.text);
    expect(withShortcut("Habla de tú.", shorter.text)).toBe(`Habla de tú. ${shorter.text}`);
    expect(withShortcut("x".repeat(MAX_ADJUSTMENT_LENGTH), shorter.text)).toHaveLength(MAX_ADJUSTMENT_LENGTH);
  });
});
