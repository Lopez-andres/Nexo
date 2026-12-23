/**
 * Herramientas para las que se exporta una skill (SPEC-SKILL-001) y dónde la
 * instala el usuario. Todas leen el mismo formato: una carpeta llamada como
 * `name` con `SKILL.md` dentro. Rutas publicadas por cada herramienta,
 * consultadas el 2026-12-21.
 */

export const SKILL_TARGETS = ["claude-code", "codex", "gemini", "other"] as const;
export type SkillTarget = (typeof SKILL_TARGETS)[number];

interface TargetInfo {
  readonly label: string;
  readonly userPaths: readonly string[];
  readonly projectPaths: readonly string[];
}

const TARGETS: Readonly<Record<SkillTarget, TargetInfo>> = {
  "claude-code": {
    label: "Claude Code",
    userPaths: ["~/.claude/skills/{name}/SKILL.md"],
    projectPaths: [".claude/skills/{name}/SKILL.md"],
  },
  codex: {
    label: "Codex",
    userPaths: ["~/.agents/skills/{name}/SKILL.md"],
    projectPaths: [".agents/skills/{name}/SKILL.md"],
  },
  gemini: {
    label: "Gemini",
    userPaths: ["~/.gemini/skills/{name}/SKILL.md", "~/.agents/skills/{name}/SKILL.md"],
    projectPaths: [".gemini/skills/{name}/SKILL.md", ".agents/skills/{name}/SKILL.md"],
  },
  other: {
    label: "Otros (estándar Agent Skills)",
    userPaths: ["~/.agents/skills/{name}/SKILL.md"],
    projectPaths: [".agents/skills/{name}/SKILL.md"],
  },
};

export function isSkillTarget(value: unknown): value is SkillTarget {
  return typeof value === "string" && (SKILL_TARGETS as readonly string[]).includes(value);
}

export function skillTargetLabel(target: SkillTarget): string {
  return TARGETS[target].label;
}

/** Rutas de instalación con el nombre de la skill; `<nombre>` si aún no hay uno. */
export function skillInstallPaths(target: SkillTarget, name: string): { readonly user: string[]; readonly project: string[] } {
  const folder = name.length > 0 ? name : "<nombre>";
  const fill = (paths: readonly string[]) => paths.map((template) => template.replace("{name}", folder));
  return { user: fill(TARGETS[target].userPaths), project: fill(TARGETS[target].projectPaths) };
}
