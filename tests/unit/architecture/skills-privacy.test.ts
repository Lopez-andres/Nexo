import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PROJECT_ROOT } from "../../support/test-env";

/**
 * NEXO-SKILL-011: el creador de skills no guarda nada (ni base de datos ni
 * almacenamiento del navegador), no ejecuta el contenido y no registra datos
 * del usuario. Solo llama al proveedor desde acciones de servidor.
 */
const SKILL_FILES = [
  "src/domain/skill.ts",
  "src/domain/skill-analysis.ts",
  "src/domain/skill-answers.ts",
  "src/domain/skill-practices.ts",
  "src/domain/provider-json.ts",
  "src/application/skill-creator-service.ts",
  ...readdirSync(path.join(PROJECT_ROOT, "src/app/skills")).filter((name) => /\.tsx?$/.test(name)).map((name) => `src/app/skills/${name}`),
];

const read = (file: string) => readFileSync(path.join(PROJECT_ROOT, file), "utf8");

describe("privacidad del creador de skills (NEXO-SKILL-011)", () => {
  it("inspecciona todos los archivos del módulo", () => {
    expect(SKILL_FILES).toEqual(expect.arrayContaining(["src/app/skills/page.tsx", "src/app/skills/skill-workspace.tsx", "src/app/skills/handlers.ts"]));
  });

  it.each(SKILL_FILES)("%s no persiste, no ejecuta contenido ni usa el SDK de IA directamente", (file) => {
    const source = read(file);
    expect(source).not.toMatch(/prisma|infrastructure\/persistence|Repository\b/i);
    expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
    expect(source).not.toMatch(/\beval\s*\(|new Function\s*\(|child_process|dangerouslySetInnerHTML/);
    expect(source).not.toMatch(/@anthropic-ai|infrastructure\/ai/);
  });

  it("solo las acciones de servidor registran errores, y solo su tipo", () => {
    const logging = SKILL_FILES.filter((file) => /console\s*\./.test(read(file)));
    expect(logging).toEqual(["src/app/skills/handlers.ts"]);
    const calls = read("src/app/skills/handlers.ts").match(/console\.\w+\([^;]*\);/g) ?? [];
    expect(calls).toHaveLength(2);
    for (const call of calls) expect(call).not.toMatch(/input\.|idea|description|sections/);
  });

  it("la raíz de composición crea el servicio sin repositorios", () => {
    const composition = read("src/infrastructure/composition.ts");
    const factory = /export function getSkillCreatorService\(\)[^{]*\{([^}]*)\}/.exec(composition);
    expect(factory?.[1]).toBeDefined();
    expect(factory![1]).not.toMatch(/Prisma|Repository/);
  });
});
