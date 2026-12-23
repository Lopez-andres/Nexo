import { ValidationError } from "./errors";

export type UserId = string;

/** Usuario propietario de prompts. */
export interface User {
  readonly id: UserId;
  readonly email: string;
  readonly createdAt: Date;
}

// Validación estructural mínima; que el correo es de la persona lo asegura Google (ADR-003).
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Normaliza el correo (recorta y pasa a minúsculas) y valida su forma básica. */
export function normalizeEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new ValidationError("email", "El correo electrónico no tiene un formato válido.");
  }
  return email;
}
