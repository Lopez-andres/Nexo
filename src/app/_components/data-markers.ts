const DATA_MARKER_PATTERN = /\[DATO:[^\]\r\n]*\]/gi;

/** Datos que la IA dejó por completar: `[DATO: …]`. */
export function findDataMarkers(content: string): string[] {
  return [...content.matchAll(DATA_MARKER_PATTERN)].map(([marker]) => marker);
}

/** Parte una línea en texto y marcadores: los de posición impar son marcadores. */
export function splitDataMarkers(line: string): string[] {
  return line.split(/(\[DATO:[^\]\r\n]*\])/gi);
}
