/**
 * Lectura del JSON que devuelve un proveedor de IA. Acepta JSON puro o
 * envuelto en un bloque de código Markdown (```json … ```), que los modelos
 * añaden a veces aunque se les pida solo JSON.
 */
export function unwrapCodeFence(textValue: string): string {
  const trimmed = textValue.trim();
  if (!trimmed.startsWith("```") || !trimmed.endsWith("```") || trimmed.length < 6) return textValue;
  const firstLineEnd = trimmed.indexOf("\n");
  if (firstLineEnd < 0) return textValue;
  const language = trimmed.slice(3, firstLineEnd).trim().toLowerCase();
  if (language !== "" && language !== "json") return textValue;
  return trimmed.slice(firstLineEnd + 1, -3);
}

/** Devuelve el valor interpretado, o `undefined` si el texto no es JSON. */
export function readProviderJson(textValue: string): unknown {
  try { return JSON.parse(unwrapCodeFence(textValue)) as unknown; }
  catch { return undefined; }
}
