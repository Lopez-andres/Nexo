import { describe, expect, it } from "vitest";

import { deriveTitle, parsePromptTitle, TITLE_MAX_LENGTH, UNTITLED } from "@/domain/prompt-title";

const PROMPT = "Necesito que por favor redactes un correo para mi jefe pidiendo el viernes libre.";

describe("Título de un prompt", () => {
  it("NEXO-PROMPT-608: acepta de 2 a 6 palabras y limpia comillas, espacios y punto final", () => {
    expect(parsePromptTitle("Correo para pedir un día libre", PROMPT)).toBe("Correo para pedir un día libre");
    expect(parsePromptTitle("  «correo   al jefe». ", PROMPT)).toBe("Correo al jefe");
    expect(parsePromptTitle("Día libre", PROMPT)).toBe("Día libre");
  });

  it.each([
    ["ausente", undefined], ["que no es texto", 42], ["vacío", "  "], ["de una palabra", "Correo"],
    ["de siete palabras", "Correo para pedir el día viernes libre"],
    ["demasiado largo", `Correo ${"a".repeat(TITLE_MAX_LENGTH)}`],
    ["que empieza por «Prompt para»", "Prompt para pedir vacaciones"],
    ["que copia el comienzo", "Necesito que por favor redactes"],
    ["que copia el comienzo sin sus signos", "necesito, que por favor"],
    ["sin letras", "--- ***"],
  ])("NEXO-PROMPT-609: rechaza un título %s", (_label, value) => {
    expect(parsePromptTitle(value, PROMPT)).toBeNull();
  });

  it("no acepta el comienzo de un prompt con encabezados Markdown", () => {
    expect(parsePromptTitle("Asesor de compras", "## Rol\n\nAsesor de compras de tecnología.")).toBeNull();
  });

  it.each([
    [PROMPT, "Redactes un correo para mi jefe pidiendo el viernes libre."],
    ["## Rol\n\nAsesor de compras de tecnología.", "Asesor de compras de tecnología."],
    ["Hola, quiero que me ayudes con una rutina", "Me ayudes con una rutina"],
    ["- **Resume** este `texto`", "Resume este texto"],
    ["1. Compara dos portátiles", "Compara dos portátiles"],
    ["Quieroteca digital", "Quieroteca digital"],
    ["por favor", "Por favor"],
    ["  \n\t", UNTITLED],
    ["***\n---", UNTITLED],
  ])("NEXO-PROMPT-609: el respaldo de %j es su comienzo limpio", (text, title) => {
    expect(deriveTitle(text)).toBe(title);
  });

  it("corta el respaldo por palabra sin pasar del máximo", () => {
    const title = deriveTitle("Escribe una guía paso a paso para configurar un servidor con copias de seguridad diarias");
    expect(title.length).toBeLessThanOrEqual(TITLE_MAX_LENGTH);
    expect(title).toMatch(/^Escribe una guía paso a paso .*\p{L}…$/u);
    expect(deriveTitle("a".repeat(200))).toHaveLength(TITLE_MAX_LENGTH);
  });
});
