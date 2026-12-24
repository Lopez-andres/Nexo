// Copia a `migrations/` (lo que aplica Amplify al desplegar) las migraciones de
// `prisma/migrations` que falten, y añade RLS a cada tabla nueva (SPEC-DEPLOY-001).
// No reescribe archivos: Amplify rechaza una migración aplicada que cambia.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/** SQL de Prisma más el cierre de la Data API: RLS activado, sin políticas ni permisos. */
export function toAmplifyMigration(sql) {
  const tables = [...sql.matchAll(/^CREATE TABLE "([^"]+)"/gm)].map(([, table]) => table);
  if (tables.length === 0) return sql;
  const rls = tables.map((table) => `ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;`).join("\n");
  return `${sql.trimEnd()}\n\n-- Amplify: sin políticas ni permisos, la Data API no llega a estas tablas.\n${rls}\n`;
}

/** Pares de migración de Prisma y archivo de Amplify, en orden. */
export function listMigrations() {
  const source = path.join(root, "prisma", "migrations");
  return readdirSync(source, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => ({ name, sql: readFileSync(path.join(source, name, "migration.sql"), "utf8"), target: path.join(root, "migrations", `${name}.sql`) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(path.join(root, "migrations"), { recursive: true });
  for (const { name, sql, target } of listMigrations()) {
    try {
      // `wx` crea el archivo o falla si ya existe, sin comprobarlo aparte.
      writeFileSync(target, toAmplifyMigration(sql), { flag: "wx" });
    } catch (error) {
      if (error.code === "EEXIST") continue;
      throw error;
    }
    console.log(`migrations/${name}.sql`);
  }
}
