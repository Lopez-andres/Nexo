import { ValidationError } from "./errors";

/** Rechaza textos vacíos o compuestos solo por espacios, sin alterar el valor. */
export function requireNonBlank(field: string, value: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(field, `El campo "${field}" no puede estar vacío.`);
  }
  return value;
}

const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** Cambia los sustitutos Unicode sueltos, que no forman un carácter, por U+FFFD. */
export function toWellFormed(value: string): string {
  return value.replaceAll(LONE_SURROGATE, "\uFFFD");
}

/**
 * Texto que PostgreSQL puede guardar: sin el carácter nulo ni sustitutos
 * sueltos. El resto se conserva exactamente como se escribió.
 */
export function toStorableText(value: string): string {
  return toWellFormed(value.replaceAll("\u0000", ""));
}
