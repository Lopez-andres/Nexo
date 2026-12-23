import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PROJECT_ROOT } from "../../support/test-env";

/**
 * NEXO-PROMPT-209: la presentación (`src/app`) usa casos de uso a través de
 * la raíz de composición y nunca accede a Prisma directamente.
 * NEXO-AI-001: la presentación no importa SDKs de IA ni adaptadores; el
 * análisis llega por la ruta `/api/ai` y la raíz de composición. La única
 * acción de análisis de prompts es «Analizar prompt» del panel (SPEC-AI-001
 * sustituye la restricción de NEXO-PROMPT-208); el creador de skills tiene la
 * suya, «Analizar idea» (SPEC-SKILL-001).
 */
const APP_DIR = path.join(PROJECT_ROOT, "src", "app");

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const IMPORT_PATTERN =
  /(?:import|export)[^'"]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
const importsOf = (source: string) =>
  [...source.matchAll(IMPORT_PATTERN)].map((m) => m[1] ?? m[2] ?? "");

const files = listSourceFiles(APP_DIR).map((f) => [path.relative(PROJECT_ROOT, f), f] as const);

describe("Dependencias de la presentación (NEXO-PROMPT-209)", () => {
  it("encuentra archivos de presentación que inspeccionar", () => {
    expect(files.length).toBeGreaterThan(8);
  });

  it.each(files)("%s no importa Prisma ni la capa de persistencia", (_relative, file) => {
    for (const specifier of importsOf(readFileSync(file, "utf8"))) {
      expect(specifier).not.toMatch(/@prisma\/|generated\/prisma|^prisma$|\bpg\b/);
      expect(specifier).not.toMatch(/infrastructure\/persistence/);
    }
  });

  it.each(files)("%s: un componente de cliente no importa infraestructura", (_relative, file) => {
    const source = readFileSync(file, "utf8");
    if (!/^\s*["']use client["']/.test(source)) return;
    for (const specifier of importsOf(source)) {
      expect(specifier).not.toMatch(/infrastructure/);
    }
  });

  it.each(files)("%s no importa SDKs ni adaptadores de IA (NEXO-AI-001)", (_relative, file) => {
    for (const specifier of importsOf(readFileSync(file, "utf8"))) {
      expect(specifier).not.toMatch(/@anthropic-ai|openai|@google\/gen|@ai-sdk|infrastructure\/ai/);
    }
  });

  it("solo la entrada y el panel de cada módulo ofrecen analizar, mediante la ruta de IA", () => {
    const offering = files.filter(([, file]) =>
      /<(button|Link|a)\b[^>]*>[^<]*(analiz|mejorar con|generar con)/i.test(readFileSync(file, "utf8")),
    );
    expect(offering.map(([relative]) => relative).sort()).toEqual([
      "src/app/prompts/[projectId]/sections-pane.tsx",
      "src/app/prompts/prompt-start.tsx",
      "src/app/skills/skill-pane.tsx",
      "src/app/skills/skill-workspace.tsx",
    ]);
    // El panel solo avisa a la sesión del prompt; ella llama a la ruta de IA.
    expect(readFileSync(path.join(APP_DIR, "prompts", "prompt-sessions.ts"), "utf8")).toContain('from "../_components/ai-call"');
    expect(readFileSync(path.join(APP_DIR, "prompts", "[projectId]", "studio.tsx"), "utf8")).toMatch(/^\s*["']use client["']/);
    expect(readFileSync(path.join(APP_DIR, "prompts", "[projectId]", "sections-pane.tsx"), "utf8")).not.toMatch(/actions"/);
    // La entrada solo crea el prompt; el análisis empieza en el estudio.
    const start = readFileSync(path.join(APP_DIR, "prompts", "prompt-start.tsx"), "utf8");
    expect(start).toContain('from "./actions"');
    expect(start).not.toContain("ai-call");
    // Igual en skills: las pantallas solo avisan a su sesión.
    expect(readFileSync(path.join(APP_DIR, "skills", "open-skill-session.ts"), "utf8")).toContain('from "../_components/ai-call"');
    for (const name of ["skill-workspace.tsx", "skill-pane.tsx", "skill-sheet.tsx"]) {
      const source = readFileSync(path.join(APP_DIR, "skills", name), "utf8");
      expect(source).toMatch(/^\s*["']use client["']/);
      expect(source).not.toMatch(/actions"/);
    }
  });

  it("la IA solo se llama desde la ruta: una acción de servidor haría esperar al guardado (NEXO-PROMPT-601)", () => {
    const callers = files.filter(([, file]) => /get(PromptAnalysis|PromptImprovement|SkillCreator)Service/.test(readFileSync(file, "utf8")));
    expect(callers.map(([relative]) => relative)).toEqual(["src/app/api/ai/route.ts"]);
    for (const [, file] of files) {
      const source = readFileSync(file, "utf8");
      if (/^\s*["']use server["']/.test(source)) expect(source).not.toMatch(/handle(AnalyzePrompt|ImprovementAction|SkillAction)/);
    }
  });
});
