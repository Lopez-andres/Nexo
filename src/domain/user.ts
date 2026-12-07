import { ValidationError } from "./errors";

export type UserId = string;

/** Usuario propietario de proyectos. La autenticación queda fuera de este alcance. */
export interface User {
  readonly id: UserId;
  readonly email: string;
  readonly createdAt: Date;
}

// Validación estructural mínima; la verificación real del correo pertenece a
// la futura especificación de autenticación.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Normaliza el correo (recorta y pasa a minúsculas) y valida su forma básica. */
export function normalizeEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new ValidationError("email", "El correo electrónico no tiene un formato válido.");
  }
  return email;
}
