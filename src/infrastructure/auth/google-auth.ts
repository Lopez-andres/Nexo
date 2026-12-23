import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";

import type { GoogleAuthConfiguration } from "@/config/env";
import type { PrismaClient } from "@/generated/prisma/client";

/** Persona con la sesión abierta. */
export interface SessionUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

const SESSION_DAYS = 7;

export const EMAIL_NOT_ALLOWED = "email_not_allowed";

const isAllowed = (config: GoogleAuthConfiguration, email: string | undefined) =>
  email !== undefined && (config.allowedEmails === "any" || config.allowedEmails.has(email.toLowerCase()));

/**
 * Inicio de sesión con Google (ADR-003). Better Auth lleva el protocolo (state,
 * PKCE, cookies firmadas) y las sesiones viven en PostgreSQL, así que cerrar la
 * sesión la invalida de verdad. De Google solo se guardan nombre, correo e
 * identificador: Nexo no llama a sus API.
 */
export function createGoogleAuth(config: GoogleAuthConfiguration, prisma: PrismaClient) {
  const auth = betterAuth({
    appName: "Nexo",
    baseURL: config.baseURL,
    secret: config.secret,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    socialProviders: {
      google: {
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        prompt: "select_account",
        // La foto obligaría al navegador a pedirla a Google en cada página.
        mapProfileToUser: () => ({ image: undefined }),
      },
    },
    account: { accountLinking: { enabled: false }, updateAccountOnSignIn: false },
    user: {
      // Se ejecuta al crear la cuenta y en cada entrada posterior.
      validateUserInfo: ({ user }) => (user.emailVerified === true && isAllowed(config, user.email) ? undefined : { error: EMAIL_NOT_ALLOWED }),
    },
    // Dura siete días desde que se entra: una página no puede renovar la cookie al leerla.
    session: { expiresIn: SESSION_DAYS * 24 * 60 * 60, disableSessionRefresh: true },
    databaseHooks: {
      account: {
        create: {
          before: async (account) => ({
            data: { ...account, accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null },
          }),
        },
      },
      session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) } },
    },
    // Si el servidor no conoce la IP, el contador es común a todos: por eso no es más estricto.
    rateLimit: { enabled: true, storage: "database", customRules: { "/sign-in/social": { window: 60, max: 20 } } },
    advanced: {
      cookiePrefix: "nexo",
      // Explícito: la biblioteca las apaga sola si ve una variable de entorno de pruebas.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      useSecureCookies: config.baseURL.startsWith("https://"),
      database: { generateId: "uuid" },
    },
    onAPIError: { errorURL: `${config.baseURL}/login` },
    telemetry: { enabled: false },
    logger: {
      // Solo el mensaje: los detalles pueden traer correos o datos de conexión.
      log: (level, message) => { if (level === "error") console.error(`[auth] ${message.split("\n")[0]}`); },
    },
  });

  return {
    handler: (request: Request): Promise<Response> => auth.handler(request),
    /** Quien tiene la sesión, o `null`. Retirar un correo de la lista cierra su acceso al momento. */
    async getUser(headers: Headers): Promise<SessionUser | null> {
      const session = await auth.api.getSession({ headers });
      if (!session || !isAllowed(config, session.user.email)) return null;
      const { id, name, email } = session.user;
      return { id, name, email };
    },
  };
}

export type GoogleAuth = ReturnType<typeof createGoogleAuth>;
