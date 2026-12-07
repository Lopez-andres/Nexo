import type { UserId } from "../user";

/**
 * Puerto que resuelve el propietario de las operaciones en curso.
 *
 * Hoy lo implementa un único usuario de espacio local porque la autenticación
 * está fuera de alcance (SPEC-PROMPT-002). Cuando exista autenticación, una
 * implementación basada en la sesión lo sustituirá sin cambiar los casos de uso.
 */
export interface CurrentOwnerProvider {
  getCurrentOwnerId(): Promise<UserId>;
}
