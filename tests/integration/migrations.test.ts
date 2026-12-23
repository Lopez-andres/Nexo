import { readdirSync, readFileSync } from "node:fs";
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

  it("NEXO-PROMPT-606: el texto único conserva las versiones anteriores y completa los análisis", async () => {
    const SINGLE_TEXT = "20261222180000_single_current_text";
    const sql = (name: string) => readFileSync(path.join(PROJECT_ROOT, "prisma", "migrations", name, "migration.sql"), "utf8");
    const undo = new Error("deshacer");

    // Un esquema aparte con las migraciones previas y datos de entonces; al final se deshace todo.
    await expect(prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('CREATE SCHEMA "legacy"');
      await tx.$executeRawUnsafe('SET LOCAL search_path TO "legacy"');
      for (const name of migrationDirs.filter((dir) => dir < SINGLE_TEXT)) await tx.$executeRawUnsafe(sql(name));
      await tx.$executeRawUnsafe(`
        INSERT INTO users (id, email) VALUES ('00000000-0000-4000-8000-000000000001', 'a@example.com');
        INSERT INTO prompt_projects (id, owner_id, name, base_text, created_at, updated_at) VALUES
          ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001', 'Con versiones', 'v1', '2026-12-01', '2026-12-01'),
          ('00000000-0000-4000-8000-000000000020', '00000000-0000-4000-8000-000000000001', 'Sin análisis', 'x', '2026-12-05', '2026-12-05');
        INSERT INTO prompt_versions (id, project_id, number, content, source, created_at) VALUES
          ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000010', 1, 'v1', 'manual', '2026-12-01'),
          ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000010', 2, 'v2', 'guided', '2026-12-10'),
          ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000020', 1, 'x', 'manual', '2026-12-05');
        INSERT INTO prompt_analyses (id, project_id, source_version_id, provider_type, model, language, sections, created_at) VALUES
          ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000011', 'anthropic', 'm', 'es', '[]', '2026-12-02'),
          ('00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000012', 'anthropic', 'm', 'es', '[]', '2026-12-11');
      `);

      await tx.$executeRawUnsafe(sql(SINGLE_TEXT));

      expect(await tx.$queryRaw`SELECT number, content FROM prompt_versions WHERE project_id = '00000000-0000-4000-8000-000000000010' ORDER BY number`)
        .toEqual([{ number: 1, content: "v1" }, { number: 2, content: "v2" }]);
      expect(await tx.$queryRaw`SELECT source_number FROM prompt_analyses ORDER BY created_at`).toEqual([{ source_number: 1 }, { source_number: 2 }]);
      // `updated_at` pasa a ser la última actividad: aquí, el segundo análisis.
      expect(await tx.$queryRaw`SELECT name, updated_at::date::text AS day FROM prompt_projects ORDER BY id`)
        .toEqual([{ name: "Con versiones", day: "2026-12-11" }, { name: "Sin análisis", day: "2026-12-05" }]);
      throw undo;
    })).rejects.toBe(undo);
  });
});
