import type { UserId } from "../user";

/**
 * Puerto que resuelve el propietario de las operaciones en curso: la persona
 * con sesión o, en modo local, el usuario del espacio local (SPEC-AUTH-001).
 * Lanza `UnauthenticatedError` si no hay sesión.
 */
export interface CurrentOwnerProvider {
  getCurrentOwnerId(): Promise<UserId>;
}
