import { describe, expect, it } from "vitest";

import { mentionsLength, onlyWordLimitChanged, withoutWordLimit, withWordLimit, wordLimitLine, wordLimitOf } from "@/domain/response-word-limit";

const LINE = "Límite de palabras en la respuesta: 200.";

describe("límite de palabras de la respuesta (SPEC-PROMPT-007)", () => {
  it("NEXO-PROMPT-701: se escribe al final, separado, en el idioma del prompt", () => {
    expect(withWordLimit("## Tarea\n\nResume.\n", 200)).toBe(`## Tarea\n\nResume.\n\n${LINE}\n`);
    expect(withWordLimit("Summarize.", 200, false)).toBe("Summarize.\n\nWord limit for the response: 200.");
    expect(wordLimitOf("Resume en 200 palabras.")).toBeNull();
  });

  it.each(["Resume.", "Resume.\n", "Resume.\n\n\n", "  \n\nResume.\n  ", "Con ```\nbloque\n``` y\r\nsaltos\r\n", "Lista:\n\n- a\n- b\n"])(
    "NEXO-PROMPT-703: activar y desactivar deja el texto idéntico (%j)", (text) => {
      const active = withWordLimit(text, 350);
      expect(wordLimitOf(active)).toBe(350);
      expect(withWordLimit(active, null)).toBe(text);
      expect(onlyWordLimitChanged(text, active)).toBe(true);
    });

  it("NEXO-PROMPT-702: mover solo cambia el número y nunca deja dos líneas", () => {
    const text = `Resume.\n\n- **Límite de palabras en la respuesta:** 200\n\nGracias.`;
    expect(withWordLimit(text, 450)).toBe("Resume.\n\n- **Límite de palabras en la respuesta:** 450\n\nGracias.");
    expect(withWordLimit(`${LINE}\n\nResume.\n\n${LINE}`, 900)).toBe("\nResume.\n\nLímite de palabras en la respuesta: 900.");
  });

  it("NEXO-PROMPT-704: lee lo escrito a mano, también fuera del rango o sin punto", () => {
    expect(wordLimitOf("Resume.\nlímite de palabras en la respuesta: 1200 palabras")).toBe(1200);
    expect(wordLimitOf("Word limit for the response: 75.")).toBe(75);
    expect(wordLimitOf(`${LINE}\n\n${wordLimitLine(500)}`)).toBe(500);
    for (const other of ["Límite de palabras en la respuesta:", "Límite de palabras en la respuesta: muchas", `Explica qué significa «${LINE}»`, `${LINE} Y sé amable.`])
      expect(wordLimitOf(other), other).toBeNull();
  });

  it("al quitar la línea de en medio no junta dos párrafos", () => {
    expect(withoutWordLimit(`Uno.\n\n${LINE}\nDos.`)).toBe("Uno.\n\nDos.");
    expect(withoutWordLimit(`Uno.\n\n${LINE}\n\nDos.`)).toBe("Uno.\n\nDos.");
    expect(withoutWordLimit("Uno.\n\nDos.")).toBe("Uno.\n\nDos.");
  });

  it("NEXO-PROMPT-706: distingue un cambio de límite de un cambio de texto", () => {
    expect(onlyWordLimitChanged(`Resume.\n\n${LINE}`, `Resume.\n\n${wordLimitLine(300)}`)).toBe(true);
    expect(onlyWordLimitChanged(`Resume.\n\n${LINE}`, `Resume bien.\n\n${LINE}`)).toBe(false);
    expect(onlyWordLimitChanged("Resume.", "Resume.")).toBe(false);
  });

  it("NEXO-PROMPT-705: reconoce cuándo se pide cambiar la extensión", () => {
    for (const text of ["Sube el límite a 500", "máximo 300 palabras", "Cambia la extensión", "Remove the word limit", "Quita el límite de palabras.", "Ajusta la extensión a algo breve", "Usa menos palabras", "en 80 palabras", "Raise the limit to 500", "Cut the response length"]) expect(mentionsLength(text), text).toBe(true);
    for (const text of ["Cambia el tono a uno más cercano.", "Agrega un ejemplo", "Use a table", "Una sola pala", "Agrega palabras clave", "cinco palabras clave", "300 palabras clave", "Usa palabras más sencillas", "Aclara que no hay límite de edad", "Exporta con extensión .csv", "una extensión de Chrome", "Mention the credit limit rules", "Use simple words"]) expect(mentionsLength(text), text).toBe(false);
  });

  it("un texto enorme no bloquea", () => {
    const huge = `${"*".repeat(30_000)}${"\n".repeat(29_000)}x`;
    const start = performance.now();
    expect(withWordLimit(withWordLimit(huge, 200), null)).toBe(huge);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
