/** Lógica de la entrada (SPEC-AUTH-001), independiente de Next.js. */

const DESTINATION = /^\/(?:prompts(?:\/[0-9a-f-]{36})?|skills)$/i;

/** Solo pantallas de Nexo: un enlace preparado no puede llevar a otro sitio después de entrar. */
export function safeDestination(next: unknown): string {
  return typeof next === "string" && DESTINATION.test(next) ? next : "/prompts";
}

const MESSAGES: Readonly<Record<string, string>> = {
  access_denied: "Cancelaste el inicio de sesión con Google. Puedes intentarlo de nuevo.",
  email_not_allowed: "Esa cuenta no tiene acceso a este Nexo. Prueba con otra o pide que agreguen tu correo.",
  state_mismatch: "El inicio de sesión caducó. Vuelve a intentarlo.",
  state_not_found: "El inicio de sesión caducó. Vuelve a intentarlo.",
};

/** Aviso para el código con el que vuelve Google o Better Auth; el código nunca se muestra. */
export function loginErrorMessage(error: unknown): string | null {
  if (typeof error !== "string" || !error) return null;
  return Object.hasOwn(MESSAGES, error) ? MESSAGES[error]! : "No se pudo iniciar sesión con Google. Inténtalo de nuevo.";
}
