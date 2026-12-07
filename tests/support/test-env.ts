import { readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

export const PROJECT_ROOT = path.resolve(import.meta.dirname, "..", "..");

/**
 * Lee TEST_DATABASE_URL del entorno o, si no está, de `.env` sin modificar
 * `process.env` (para no filtrar DATABASE_URL de desarrollo a las pruebas).
 */
export function readTestDatabaseUrlSource(): string | undefined {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  try {
    const parsed = parseEnv(readFileSync(path.join(PROJECT_ROOT, ".env"), "utf8"));
    return parsed.TEST_DATABASE_URL;
  } catch {
    return undefined;
  }
}

/**
 * Salvaguarda: las pruebas de integración borran la base. Solo se permite una
 * base cuyo nombre termine en `_test` y que no sea la base de desarrollo.
 */
export function assertDisposableTestDatabase(testUrl: string, devUrl?: string): void {
  const databaseName = new URL(testUrl).pathname.replace(/^\//, "");
  if (!databaseName.endsWith("_test")) {
    throw new Error(
      "TEST_DATABASE_URL debe apuntar a una base cuyo nombre termine en `_test`; las pruebas de integración borran su contenido.",
    );
  }
  if (devUrl && devUrl === testUrl) {
    throw new Error("TEST_DATABASE_URL no puede ser igual a DATABASE_URL.");
  }
}
