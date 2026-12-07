import { requireTestDatabaseUrl } from "../../src/config/env";
import { createPrismaClient } from "../../src/infrastructure/persistence/prisma-client";
import { runPrismaCli } from "../support/prisma-cli";
import { assertDisposableTestDatabase, readTestDatabaseUrlSource } from "../support/test-env";

/**
 * Prepara la base de pruebas desde cero en cada ejecución:
 * 1. borra el esquema `public` (solo en una base `*_test`);
 * 2. aplica TODAS las migraciones con `prisma migrate deploy`.
 * Así cada ejecución demuestra que las migraciones son reproducibles.
 */
export default async function setup(): Promise<void> {
  const testUrl = requireTestDatabaseUrl({ TEST_DATABASE_URL: readTestDatabaseUrlSource() });
  assertDisposableTestDatabase(testUrl, process.env.DATABASE_URL);

  const prisma = createPrismaClient(testUrl);
  try {
    await prisma.$executeRawUnsafe("DROP SCHEMA IF EXISTS public CASCADE");
    await prisma.$executeRawUnsafe("CREATE SCHEMA public");
  } finally {
    await prisma.$disconnect();
  }

  const deploy = runPrismaCli(["migrate", "deploy"], testUrl);
  if (deploy.status !== 0) {
    throw new Error(`prisma migrate deploy falló en la base de pruebas:\n${deploy.output}`);
  }
}
