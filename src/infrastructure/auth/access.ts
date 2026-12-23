import { headers } from "next/headers";

import { isLoopbackHost, readAuthMode, requireGoogleAuthConfiguration, type AuthMode } from "@/config/env";
import { UnauthenticatedError } from "@/domain/errors";

import { getPrismaClient } from "../persistence/prisma-client";
import { createGoogleAuth, type GoogleAuth, type SessionUser } from "./google-auth";

let googleAuth: GoogleAuth | undefined;

/** Se crea al usarlo: sin configurar, la aplicación arranca y la entrada explica qué falta. */
export function getGoogleAuth(): GoogleAuth {
  googleAuth ??= createGoogleAuth(requireGoogleAuthConfiguration(), getPrismaClient());
  return googleAuth;
}

export interface Access {
  readonly mode: AuthMode;
  /** `null` en modo local, donde no hay cuentas. */
  readonly user: SessionUser | null;
}

/**
 * Comprueba que quien hace la petición en curso puede usar Nexo. Lanza
 * `UnauthenticatedError` sin sesión y `ConfigurationError` si falta configurar
 * el acceso. En modo local solo se atiende a este equipo (NEXO-AUTH-002).
 */
export async function requireAccess(): Promise<Access> {
  // Lo primero: así ninguna página se genera al compilar con la configuración de entonces.
  const requestHeaders = await headers();
  const mode = readAuthMode();
  if (mode === "local") {
    const hosts = [requestHeaders.get("host"), requestHeaders.get("x-forwarded-host")].filter((host) => host !== null);
    if (hosts.length === 0 || !hosts.every(isLoopbackHost)) throw new UnauthenticatedError();
    return { mode, user: null };
  }
  const user = await getGoogleAuth().getUser(requestHeaders);
  if (!user) throw new UnauthenticatedError();
  return { mode, user };
}
