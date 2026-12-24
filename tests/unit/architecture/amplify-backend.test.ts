import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PROJECT_ROOT } from "../../support/test-env";

const PRISMA = path.join(PROJECT_ROOT, "prisma", "migrations");
const AMPLIFY = path.join(PROJECT_ROOT, "migrations");
const read = (...parts: string[]) => readFileSync(path.join(...parts), "utf8");

const names = readdirSync(PRISMA, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
const tablesIn = (sql: string) => [...sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?"?(?:public"?\.)?"?(\w+)/gi)].map((match) => match[1]);
const withRls = (sql: string) => [...sql.matchAll(/ALTER TABLE "(\w+)" ENABLE ROW LEVEL SECURITY;/g)].map((match) => match[1]);

describe("Backend de Amplify (SPEC-DEPLOY-001)", () => {
  it("NEXO-DEPLOY-004: Amplify aplica las mismas migraciones que Prisma (si falla: npm run db:amplify)", () => {
    expect(readdirSync(AMPLIFY).sort()).toEqual(names.map((name) => `${name}.sql`));
    for (const name of names) {
      expect(name).toMatch(/^\d{14}_[a-z0-9_]+$/);
      const copy = read(AMPLIFY, `${name}.sql`);
      const original = read(PRISMA, name, "migration.sql").trimEnd();
      expect(copy.startsWith(original), name).toBe(true);
      // Lo único añadido es un comentario y la activación de RLS.
      expect(copy.slice(original.length)).toMatch(/^\s*(-- Amplify: .*\n(ALTER TABLE "\w+" ENABLE ROW LEVEL SECURITY;\n)+)?$/);
    }
  });

  it("NEXO-DEPLOY-005: cada tabla activa RLS al crearse y ninguna se abre a la Data API", () => {
    const all = names.map((name) => read(AMPLIFY, `${name}.sql`));
    expect(all.flatMap(tablesIn).length).toBeGreaterThan(0);
    for (const sql of all) {
      expect(withRls(sql)).toEqual(tablesIn(sql));
      expect(sql).not.toMatch(/\bGRANT\b|CREATE POLICY|DISABLE ROW LEVEL|SECURITY DEFINER/i);
    }
  });

  it("NEXO-DEPLOY-006: el inicio de sesión del backend no ofrece ninguna forma de entrar", () => {
    const config = JSON.parse(read(PROJECT_ROOT, "amplify.jsonc").replace(/^\s*\/\/.*$/gm, ""));
    expect(config.name).toBe("nexo");
    expect(config.backend.auth).toEqual({ appName: "Nexo", emailAndPassword: { enabled: false, disableSignUp: true } });
    for (const environment of Object.values(config.env)) expect(environment).not.toHaveProperty("backend");
  });

  it("NEXO-DEPLOY-009: el estado local del backend no se versiona", () => {
    const ignored = read(PROJECT_ROOT, ".gitignore").split("\n");
    expect(ignored).toEqual(expect.arrayContaining([".secrets/", "/amplify.local.json", "/.amplify/", ".env"]));
  });
});
