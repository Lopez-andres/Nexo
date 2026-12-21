import { requireTestDatabaseUrl } from "../../src/config/env";
import { createPrismaClient } from "../../src/infrastructure/persistence/prisma-client";
import { startFakeAnthropicServer } from "../support/fake-anthropic-server";
import { runPrismaCli } from "../support/prisma-cli";
import { assertDisposableTestDatabase, readTestDatabaseUrlSource } from "../support/test-env";
import { FAKE_ANTHROPIC_PORT } from "./environment";

/**
 * Base de pruebas desde cero (solo `*_test`) y servidor Anthropic falso en un
 * puerto fijo. Devuelve la limpieza que Playwright ejecuta al terminar.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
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
  if (deploy.status !== 0) throw new Error(`prisma migrate deploy falló en la base de pruebas:\n${deploy.output}`);

  const server = await startFakeAnthropicServer("valid", { port: FAKE_ANTHROPIC_PORT, controlEndpoint: true });
  return () => server.close();
}
