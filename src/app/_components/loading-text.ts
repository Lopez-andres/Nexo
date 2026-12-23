/** Textos de las pantallas de carga (SPEC-UI-002, NEXO-UI-024). */

export type LoadingKind = "prompts.analyze" | "prompts.write" | "prompts.adjust" | "skills.analyze" | "skills.describe" | "skills.shape";

export const PHRASE_SECONDS = 3;
export const LONG_WAIT_SECONDS = 20;
export const VERY_LONG_WAIT_SECONDS = 60;

/**
 * `status` nombra la operación en la barra; `phrases` se turnan mientras dura.
 * Dicen qué se le pidió a la IA, no en qué paso va: eso no se puede comprobar.
 */
export const LOADING_TEXT: Readonly<Record<LoadingKind, { readonly status: string; readonly phrases: readonly string[] }>> = {
  "prompts.analyze": {
    status: "Analizando tu prompt…",
    phrases: ["Leyendo tu prompt", "Buscando qué secciones faltan", "Preparando opciones para ti"],
  },
  "prompts.write": {
    status: "Escribiendo tu prompt…",
    phrases: ["Escribiendo con tus respuestas", "Eligiendo la técnica para tu tarea", "Cuidando que quede claro"],
  },
  "prompts.adjust": {
    status: "Aplicando tu cambio…",
    phrases: ["Aplicando solo lo que pediste", "Conservando el resto del texto", "Cuidando que quede claro"],
  },
  "skills.analyze": {
    status: "Analizando tu idea…",
    phrases: ["Leyendo tu idea de skill", "Buscando qué falta definir", "Preparando opciones para ti"],
  },
  "skills.describe": {
    status: "Proponiendo descripciones…",
    phrases: ["Leyendo tus respuestas", "Probando otros enfoques", "Cuidando que diga cuándo usarla"],
  },
  "skills.shape": {
    status: "Dando forma a tu skill…",
    phrases: ["Ordenando tus respuestas", "Aplicando las prácticas de tu herramienta", "Cuidando el formato del SKILL.md"],
  },
};

export function loadingPhrase(kind: LoadingKind, seconds: number): string {
  const { phrases } = LOADING_TEXT[kind];
  return phrases[Math.floor(seconds / PHRASE_SECONDS) % phrases.length]!;
}

/** Mensaje según la espera. Nunca promete cuánto falta. */
export function waitMessage(seconds: number): string {
  if (seconds >= VERY_LONG_WAIT_SECONDS) return "Está tardando más de lo normal, pero sigue en curso. Puedes ir al otro módulo: no se pierde nada.";
  if (seconds >= LONG_WAIT_SECONDS) return "Sigo trabajando en ello. Los textos largos toman más tiempo.";
  return "Puedes ir al otro módulo mientras tanto.";
}
