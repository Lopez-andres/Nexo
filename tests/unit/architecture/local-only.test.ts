import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

/**
 * Sin autenticación, y con un proveedor que gasta la suscripción personal
 * (ADR-007), Nexo solo puede atender a este equipo (NEXO-AI-014). Next escucha
 * en todas las interfaces de red si no se le indica otra cosa.
 */
describe("la aplicación solo escucha en este equipo", () => {
  const { scripts } = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> };

  test.each(["dev", "start"])("npm run %s usa localhost", (name) => {
    expect(scripts[name]).toMatch(/^next (dev|start) --hostname localhost$/);
  });
});
