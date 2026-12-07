import { readdirSync } from "node:fs";
import path from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { requireTestDatabaseUrl } from "@/config/env";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";

import { runPrismaCli } from "../support/prisma-cli";
import { PROJECT_ROOT } from "../support/test-env";

/**
 * Prueba de migración en una base de pruebas. El global setup ya borró el
 * esquema y aplicó las migraciones desde cero; aquí se verifica el resultado.
 */
const testUrl = requireTestDatabaseUrl();
const prisma = createPrismaClient(testUrl);

const migrationDirs = readdirSync(path.join(PROJECT_ROOT, "prisma", "migrations"), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Migraciones de PostgreSQL", () => {
  it("hay al menos una migración versionada", () => {
    expect(migrationDirs.length).toBeGreaterThanOrEqual(1);
  });

  it("todas las migraciones se aplicaron por completo sobre una base vacía", async () => {
    const applied = await prisma.$queryRaw<
      { migration_name: string; finished_at: Date | null; rolled_back_at: Date | null }[]
    >`SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations ORDER BY migration_name`;

    expect(applied.map((m) => m.migration_name)).toEqual(migrationDirs);
    for (const migration of applied) {
      expect(migration.finished_at).not.toBeNull();
      expect(migration.rolled_back_at).toBeNull();
    }
  });

  it("crea las tablas del modelo inicial", async () => {
    const tables = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name`;
    expect(tables.map((t) => t.table_name)).toEqual(
      expect.arrayContaining(["users", "prompt_projects", "prompt_versions"]),
    );
  });

  it("el esquema migrado coincide exactamente con schema.prisma (sin deriva)", () => {
    const diff = runPrismaCli(
      ["migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema.prisma", "--exit-code"],
      testUrl,
    );
    expect(diff.status, diff.output).toBe(0);
  });

  it("volver a aplicar las migraciones es idempotente", () => {
    const deploy = runPrismaCli(["migrate", "deploy"], testUrl);
    expect(deploy.status, deploy.output).toBe(0);
    expect(deploy.output).toMatch(/No pending migrations/i);
  });
});
