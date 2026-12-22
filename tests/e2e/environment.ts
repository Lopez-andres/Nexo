/** Valores ficticios del entorno de las pruebas de interfaz. Nunca credenciales reales. */
export const E2E_PORT = 3200;
export const FAKE_ANTHROPIC_PORT = 4010;
export const FAKE_ANTHROPIC_URL = `http://127.0.0.1:${FAKE_ANTHROPIC_PORT}`;
export const E2E_ANTHROPIC_ENV = {
  // Manda sobre el .env local: las pruebas nunca usan el proveedor Claude Code ni la cuenta de nadie.
  AI_PROVIDER: "anthropic",
  ANTHROPIC_API_KEY: "test-only-fake-key",
  ANTHROPIC_MODEL: "test-model",
  ANTHROPIC_BASE_URL: FAKE_ANTHROPIC_URL,
} as const;
