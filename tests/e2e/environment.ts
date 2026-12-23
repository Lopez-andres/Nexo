/** Valores ficticios del entorno de las pruebas de interfaz. Nunca credenciales reales. */
export const E2E_PORT = 3200;
/** Segundo servidor, con inicio de sesión. */
export const LOGIN_PORT = 3201;
export const LOGIN_URL = `http://localhost:${LOGIN_PORT}`;
export const FAKE_ANTHROPIC_PORT = 4010;
export const FAKE_ANTHROPIC_URL = `http://127.0.0.1:${FAKE_ANTHROPIC_PORT}`;
export const E2E_ANTHROPIC_ENV = {
  // Manda sobre el .env local: las pruebas nunca usan el proveedor Claude Code ni la cuenta de nadie.
  AI_PROVIDER: "anthropic",
  ANTHROPIC_API_KEY: "test-only-fake-key",
  ANTHROPIC_MODEL: "test-model",
  ANTHROPIC_BASE_URL: FAKE_ANTHROPIC_URL,
} as const;

export const E2E_AUTH_SECRET = "clave-ficticia-solo-para-pruebas-0123456789";
export const E2E_GOOGLE_AUTH_ENV = {
  AUTH_MODE: "google",
  GOOGLE_CLIENT_ID: "cliente-ficticio",
  GOOGLE_CLIENT_SECRET: "secreto-ficticio",
  BETTER_AUTH_SECRET: E2E_AUTH_SECRET,
  BETTER_AUTH_URL: LOGIN_URL,
  AUTH_ALLOWED_EMAILS: "ana@example.com,luis@example.com",
} as const;
