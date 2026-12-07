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
