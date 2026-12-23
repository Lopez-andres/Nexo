import { SECTION_HEADINGS } from "./prompt-draft";

/**
 * Título de un prompt en el historial (SPEC-PROMPT-006): dice para qué sirve en
 * pocas palabras. Lo escribe la IA al analizar; mientras no exista o no sea
 * válido, se usa el comienzo limpio del texto.
 */
export const TITLE_MAX_LENGTH = 60;
export const TITLE_MIN_WORDS = 2;
export const TITLE_MAX_WORDS = 6;
export const UNTITLED = "Prompt sin título";

const words = (text: string) => text.split(/\s+/).filter(Boolean);
const comparable = (text: string) => words(text.toLowerCase().replaceAll(/[^\p{L}\p{N}\s]/gu, " ")).join(" ");
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** Título de la IA listo para guardar, o `null` si no cumple las reglas. */
export function parsePromptTitle(value: unknown, promptText: string): string | null {
  if (typeof value !== "string") return null;
  const title = words(value).join(" ").replace(/^["'«“]+/, "").replace(/["'»”.]+$/, "").trim();
  const count = words(title).length;
  if (count < TITLE_MIN_WORDS || count > TITLE_MAX_WORDS || title.length > TITLE_MAX_LENGTH) return null;
  if (/^prompt\s+(para|de|sobre)\b/i.test(title)) return null;
  const plain = comparable(title);
  if (!plain || comparable(cleanLines(promptText).join(" ")).startsWith(plain)) return null;
  return capitalize(title);
}

/** Fórmulas de cortesía o de petición que no dicen de qué trata el prompt. */
const FILLERS = [
  "hola", "buenas", "buenos días", "buenas tardes", "por favor", "porfa", "oye", "claude", "chatgpt",
  "necesito que", "necesito", "quiero que", "quiero", "quisiera que", "quisiera", "me gustaría que", "me gustaría",
  "podrías", "puedes", "puedo", "ayúdame a", "ayúdame con", "la idea es que", "es que", "vale", "ok",
  "please", "i need you to", "i need", "i want you to", "i want", "can you", "could you", "help me",
];

const HEADINGS = new Set<string>(SECTION_HEADINGS);

/** Líneas con contenido, sin marcas de Markdown y sin los encabezados de sección. */
function cleanLines(text: string): string[] {
  return text.split(/\r?\n/)
    .map((line) => line.trim().replace(/^(?:[#>*+-]+|\d+[.)])\s+/, "").replaceAll(/\*\*|__|`/g, "").trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line) && !HEADINGS.has(line.toLowerCase().replace(/:$/, "")));
}

function withoutFillers(line: string): string {
  let rest = line;
  for (;;) {
    rest = rest.replace(/^[\s,;:.!¡?¿-]+/, "");
    const lower = rest.toLowerCase();
    const filler = FILLERS.find((phrase) => lower.startsWith(phrase) && !/^[\p{L}\p{N}]/u.test(rest.slice(phrase.length)));
    if (!filler) return rest;
    rest = rest.slice(filler.length);
  }
}

/** Título de respaldo: el comienzo del texto sin Markdown ni fórmulas (NEXO-PROMPT-609). */
export function deriveTitle(promptText: string): string {
  const lines = cleanLines(promptText);
  const line = lines.map(withoutFillers).find(Boolean) ?? lines[0];
  if (!line) return UNTITLED;
  if (line.length <= TITLE_MAX_LENGTH) return capitalize(line);
  let title = "";
  for (const word of words(line)) {
    const next = title ? `${title} ${word}` : word;
    if (next.length >= TITLE_MAX_LENGTH) break;
    title = next;
  }
  return capitalize(`${title || line.slice(0, TITLE_MAX_LENGTH - 1)}…`);
}
