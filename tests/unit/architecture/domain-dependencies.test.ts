import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PROJECT_ROOT } from "../../support/test-env";

/**
 * NEXO-FOUNDATION-005: el dominio no importa SDKs de proveedores de IA ni
 * maneja API keys. Regla más estricta: el dominio solo puede importar
 * módulos relativos dentro de `src/domain` (ni frameworks, ni ORM, ni SDKs).
 */
const DOMAIN_DIR = path.join(PROJECT_ROOT, "src", "domain");

function listTypeScriptFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listTypeScriptFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const IMPORT_PATTERN = /(?:import|export)[^'"]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)/g;

function importsOf(source: string): string[] {
  return [...source.matchAll(IMPORT_PATTERN)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
}

const files = listTypeScriptFiles(DOMAIN_DIR);

describe("Dependencias del dominio (NEXO-FOUNDATION-005)", () => {
  it("encuentra archivos de dominio que inspeccionar", () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files.map((f) => [path.relative(PROJECT_ROOT, f), f]))(
    "%s solo importa módulos relativos del propio dominio",
    (_relative, file) => {
      const source = readFileSync(file, "utf8");
      for (const specifier of importsOf(source)) {
        expect(specifier, `import no permitido: ${specifier}`).toMatch(/^\.{1,2}\//);
        const resolved = path.resolve(path.dirname(file), specifier);
        expect(resolved.startsWith(DOMAIN_DIR), `sale del dominio: ${specifier}`).toBe(true);
      }
    },
  );

  it.each(files.map((f) => [path.relative(PROJECT_ROOT, f), f]))(
    "%s no lee variables de entorno ni contiene claves API",
    (_relative, file) => {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/process\.env/);
      expect(source).not.toMatch(/\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{16,}/);
      expect(source).not.toMatch(/\bAIza[0-9A-Za-z_-]{30,}/);
    },
  );
});
