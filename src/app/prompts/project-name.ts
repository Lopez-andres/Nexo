/** Longitud máxima del nombre que se propone a partir del prompt. */
export const DERIVED_NAME_MAX = 60;

/**
 * Nombre del proyecto cuando la persona no escribe uno (SPEC-UI-001, propuesta):
 * la primera línea con texto del prompt, recortada a una longitud legible.
 */
export function deriveProjectName(baseText: string): string {
  const firstLine = baseText.split(/\r?\n/).map((line) => line.trim()).find((line) => line.length > 0) ?? "";
  const words = firstLine.split(/\s+/).filter(Boolean);
  let name = "";
  for (const word of words) {
    const next = name ? `${name} ${word}` : word;
    if (next.length > DERIVED_NAME_MAX) break;
    name = next;
  }
  if (!name) return firstLine.slice(0, DERIVED_NAME_MAX - 1) + (firstLine.length >= DERIVED_NAME_MAX ? "…" : "");
  return name.length < firstLine.length ? `${name}…` : name;
}

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
