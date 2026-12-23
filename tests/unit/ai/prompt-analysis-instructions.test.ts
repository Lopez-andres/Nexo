import { describe, expect, it } from "vitest";

import { TASK_TECHNIQUES } from "@/domain/prompt-techniques";
import { PROMPT_ANALYSIS_SYSTEM } from "@/infrastructure/ai/prompt-analysis-instructions";

describe("instrucciones del análisis", () => {
  it("NEXO-PROMPT-610: piden de 3 a 5 opciones distintas y permiten menos si no hay más razonables", () => {
    expect(PROMPT_ANALYSIS_SYSTEM).toMatch(/entre 3 y 5 respuestas concretas, distintas entre sí y adaptadas/);
    expect(PROMPT_ANALYSIS_SYSTEM).toMatch(/Devuelve menos solo si no hay más opciones razonables/);
  });

  it("NEXO-PROMPT-610 y 707: cada opción responde por sí sola y nadie pregunta por el número de palabras", () => {
    expect(PROMPT_ANALYSIS_SYSTEM).toContain("sin tener que pegar o indicar algo después");
    expect(PROMPT_ANALYSIS_SYSTEM).toContain("Sin ejemplos: no hacen falta para esta tarea");
    expect(PROMPT_ANALYSIS_SYSTEM).toContain("No preguntes por el número de palabras");
  });

  it("NEXO-PROMPT-610: las preguntas y opciones siguen cada tipo de tarea de la tabla", () => {
    for (const { task } of TASK_TECHNIQUES) expect(PROMPT_ANALYSIS_SYSTEM).toContain(task.toLowerCase());
  });

  it("NEXO-PROMPT-612: proponen no usar rol y prohíben inventar credenciales", () => {
    expect(PROMPT_ANALYSIS_SYSTEM).toContain("Sin rol: no hace falta para esta tarea");
    expect(PROMPT_ANALYSIS_SYSTEM).toContain("Nunca inventes credenciales");
  });
});
