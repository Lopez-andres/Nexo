import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PROJECT_ROOT } from "../../support/test-env";

/** NEXO-AUTH-006 y 007: una pantalla, acción o ruta nueva no puede olvidar el control de acceso. */
const read = (file: string) => readFileSync(path.join(PROJECT_ROOT, file), "utf8");
const appFiles = readdirSync(path.join(PROJECT_ROOT, "src/app"), { recursive: true, encoding: "utf8" }).map((file) => `src/app/${file}`);

/** Las que no muestran nada de nadie: la entrada y dos redirecciones. */
const OPEN_PAGES = ["src/app/login/page.tsx", "src/app/page.tsx", "src/app/prompts/new/page.tsx"];

describe("control de acceso", () => {
  it("toda página de trabajo empieza por comprobar el acceso", () => {
    const pages = appFiles.filter((file) => /(^|\/)page\.tsx$/.test(file) && !OPEN_PAGES.includes(file));
    expect(pages.length).toBeGreaterThanOrEqual(3);
    for (const page of pages) expect(read(page), page).toMatch(/await requirePageAccess\(/);
    for (const page of OPEN_PAGES.slice(1)) expect(read(page), page).toMatch(/\{\s*redirect\("\/prompts"\);\s*\}/);
  });

  it("toda ruta HTTP está revisada: IA con acceso, entrada con lista cerrada y salud sin datos", () => {
    expect(appFiles.filter((file) => file.endsWith("route.ts")).sort()).toEqual(["src/app/api/ai/route.ts", "src/app/api/auth/[...path]/route.ts", "src/app/api/health/route.ts"]);
    expect(read("src/app/api/ai/route.ts")).toContain("authorize: requireAccess");
    expect(read("src/app/api/auth/[...path]/route.ts")).toContain("isAuthRoute(");
  });

  it("los servicios de la aplicación solo reciben prompts de quien hace la petición", () => {
    const composition = read("src/infrastructure/composition.ts");
    const direct = [...composition.matchAll(/new PrismaPromptProjectRepository\(/g)].length;
    // Uno, envuelto en `ownedProjects`; otro, el de los títulos, que solo usa `scripts/`.
    expect(direct).toBe(2);
    expect(composition).toMatch(/new OwnedPromptProjects\(new PrismaPromptProjectRepository\(/);
    for (const file of appFiles.filter((name) => /\.tsx?$/.test(name))) expect(read(file), file).not.toMatch(/getPromptTitleService|getLocalOwnerProvider/);
  });
});
