import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import { readTestDatabaseUrlSource } from "./tests/support/test-env.ts";

const testDatabaseUrl = readTestDatabaseUrlSource() ?? "";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // Los componentes de pantalla se prueban con Playwright, que no aporta a esta cobertura.
      exclude: ["src/generated/**", "src/**/*.d.ts", "src/app/**/*.tsx"],
      reporter: ["text-summary", "lcov", "html"],
      reportsDirectory: "coverage",
      // Mínimos actuales: dominio y aplicación concentran las reglas; la interfaz (`.tsx`) se mide con Playwright.
      thresholds: {
        lines: 60,
        "src/domain/**": { lines: 90, branches: 85 },
        "src/application/**": { lines: 90, branches: 75 },
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: ["tests/integration/global-setup.ts"],
          // Las pruebas comparten la base de pruebas: se ejecutan en serie.
          fileParallelism: false,
          // DATABASE_URL apunta SIEMPRE a la base de pruebas en este proyecto.
          env: { DATABASE_URL: testDatabaseUrl, TEST_DATABASE_URL: testDatabaseUrl },
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
