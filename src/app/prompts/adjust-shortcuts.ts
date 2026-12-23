import { MAX_ADJUSTMENT_LENGTH } from "@/domain/prompt-improvement";

/** Atajos de «Ajuste libre»: rellenan el campo para completarlo antes de enviarlo. */
export const SHORTCUTS = [
  { label: "Más corto", text: "Hazlo más corto: deja solo lo que cambia el resultado." },
  { label: "Más detallado", text: "Hazlo más detallado: precisa qué se espera en cada parte." },
  { label: "Otro tono", text: "Cambia el tono a uno más cercano." },
  { label: "Otro formato", text: "Pide el resultado en una tabla." },
  { label: "Agregar un ejemplo", text: "Agrega un ejemplo del resultado que espero." },
] as const;

/** Un atajo reemplaza a otro, pero nunca lo que escribió la persona. */
export function withShortcut(current: string, shortcut: string): string {
  const text = current.trim();
  return !text || SHORTCUTS.some((item) => item.text === text) ? shortcut : `${text} ${shortcut}`.slice(0, MAX_ADJUSTMENT_LENGTH);
}
