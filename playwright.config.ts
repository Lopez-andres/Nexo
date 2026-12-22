import { defineConfig } from "@playwright/test";

import { readTestDatabaseUrlSource } from "./tests/support/test-env";
import { E2E_ANTHROPIC_ENV, E2E_PORT } from "./tests/e2e/environment";

const testDatabaseUrl = readTestDatabaseUrlSource() ?? "";

/**
 * Pruebas de interfaz contra la versión compilada (`next build` + `next start`)
 * con la base de pruebas y el servidor Anthropic falso. No usa `next dev`: su
 * caché compartida con el servidor de desarrollo llegaba a recargar la página
 * en bucle. Usa el Google Chrome instalado: no descarga navegadores.
 */
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // Comparten base y servidor falso: en serie.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    channel: "chrome",
    headless: true,
    locale: "es-CO",
    permissions: ["clipboard-read", "clipboard-write"],
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npx next build && npx next start --port ${E2E_PORT} --hostname localhost`,
    url: `http://localhost:${E2E_PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { DATABASE_URL: testDatabaseUrl, ...E2E_ANTHROPIC_ENV },
  },
});
