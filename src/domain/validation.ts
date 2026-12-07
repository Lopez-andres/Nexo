import { ValidationError } from "./errors";

/** Rechaza textos vacíos o compuestos solo por espacios, sin alterar el valor. */
export function requireNonBlank(field: string, value: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(field, `El campo "${field}" no puede estar vacío.`);
  }
  return value;
}
