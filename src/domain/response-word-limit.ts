/**
 * Límite de palabras de la respuesta (SPEC-PROMPT-007). Es una línea del propio
 * prompt: el texto es la única fuente y el control de la pantalla solo la
 * escribe, la cambia o la quita.
 */
export const MIN_WORD_LIMIT = 50;
export const MAX_WORD_LIMIT = 1000;
export const WORD_LIMIT_STEP = 50;
export const DEFAULT_WORD_LIMIT = 200;

const LABEL_ES = "Límite de palabras en la respuesta";
const LABEL_EN = "Word limit for the response";
const LABELS = [LABEL_ES, LABEL_EN].map((label) => label.toLowerCase());
/** Ninguna línea de límite es más larga: evita examinar párrafos enteros. */
const MAX_LINE_LENGTH = 120;

/** La línea exacta que se escribe en el prompt. */
export const wordLimitLine = (limit: number, spanish = true): string => `${spanish ? LABEL_ES : LABEL_EN}: ${limit}.`;

/** Número de una línea de límite, aunque la IA le haya puesto negrita o viñeta; `null` si es otra cosa. */
function readLine(line: string): number | null {
  if (line.length > MAX_LINE_LENGTH) return null;
  const plain = line.replaceAll(/[*_`>]/g, "").trim().replace(/^- /, "").toLowerCase();
  const label = LABELS.find((item) => plain.startsWith(item));
  const digits = label && /^ ?: ?(\d{1,6})(?: (?:palabras|words))?\.?$/.exec(plain.slice(label.length))?.[1];
  return digits ? Number(digits) : null;
}

/** Límite que dice el texto; si hay varias líneas, vale la última. */
export function wordLimitOf(text: string): number | null {
  return text.split("\n").map(readLine).findLast((limit) => limit !== null) ?? null;
}

/** El texto sin su límite. Lo demás queda idéntico, también los saltos finales. */
export function withoutWordLimit(text: string): string {
  const lines = text.split("\n");
  const kept: string[] = [];
  for (const [index, line] of lines.entries()) {
    if (readLine(line) === null) {
      kept.push(line);
      continue;
    }
    // Se quita también la línea en blanco que la separaba, salvo que ahora separe dos párrafos.
    const next = lines[index + 1];
    if (kept.at(-1) === "" && !next?.trim()) kept.pop();
  }
  return kept.join("\n");
}

/** El texto con ese límite escrito una sola vez, o sin límite si es `null`. */
export function withWordLimit(text: string, limit: number | null, spanish = true): string {
  if (limit === null) return withoutWordLimit(text);
  const lines = text.split("\n");
  const position = lines.findLastIndex((line) => readLine(line) !== null);
  const isOnlyOne = position >= 0 && !lines.slice(0, position).some((line) => readLine(line) !== null);
  // Mover el control cambia el número en su sitio, con el formato que tuviera la línea.
  if (isOnlyOne) return lines.with(position, lines[position]!.replace(/\d+/, String(limit))).join("\n");

  const clean = withoutWordLimit(text);
  let end = clean.length;
  while (clean[end - 1] === "\n") end--;
  return `${clean.slice(0, end)}\n\n${wordLimitLine(limit, spanish)}${clean.slice(end)}`;
}

/** Entre los dos textos solo cambió el límite de palabras. */
export const onlyWordLimitChanged = (before: string, after: string): boolean =>
  before !== after && withoutWordLimit(before) === withoutWordLimit(after);

/** La instrucción habla de la extensión: el cambio de límite lo pidió la persona. */
export const mentionsLength = (instruction: string): boolean =>
  /palabras?\b|l[ií]mite|extensi[oó]n|\bwords?\b|\blimit\b|\blength\b/i.test(instruction);

/** Cómo debe tratar la IA el límite al escribir o cambiar un prompt. */
export const WORD_LIMIT_RULE = `Límite de palabras: si la persona fijó un máximo de palabras para toda la respuesta, se escribe una sola vez, como última línea del prompt y con esta forma exacta: «${wordLimitLine(DEFAULT_WORD_LIMIT)}» (en un prompt en inglés, «${wordLimitLine(DEFAULT_WORD_LIMIT, false)}»). No lo repitas en otra sección y no lo añadas si nadie lo pidió. Si "parameters.wordLimit" trae un número, ese es el límite y vale más que cualquier otro. Pide un nivel de detalle que quepa en él, sin quitar nada de lo que la persona pidió.`;
