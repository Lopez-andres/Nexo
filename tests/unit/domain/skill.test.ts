import { describe, expect, it } from "vitest";
import { parse } from "yaml";

import { ValidationError } from "@/domain/errors";
import {
  SKILL_SECTION_KEYS, hasBlockingIssues, serializeSkillMarkdown, validateSkillDescription, validateSkillDraft,
  validateSkillName, yamlQuoted, type SkillDraft, type SkillSection, type SkillSectionKey, type SkillSectionStatus,
} from "@/domain/skill";
import {
  COMMON_SKILL_PRACTICES, SKILL_PRACTICES_DATE, SKILL_TARGETS, isSkillTarget, skillInstallPaths, skillInvocation, skillTool, skillToolLabel,
} from "@/domain/skill-practices";

function draft(overrides: Partial<Omit<SkillDraft, "sections">> = {}, sections: Partial<Record<SkillSectionKey, { text: string; status?: SkillSectionStatus }>> = {}): SkillDraft {
  const base = Object.fromEntries(SKILL_SECTION_KEYS.map((key) => [key, { text: "", status: "missing" }])) as Record<SkillSectionKey, SkillSection>;
  for (const [key, value] of Object.entries(sections)) {
    base[key as SkillSectionKey] = { text: value.text, status: value.status ?? "answered" };
  }
  return { name: "revisar-contratos", description: "Revisa contratos y señala cláusulas de riesgo. Úsala al recibir un contrato.", sections: base, ...overrides };
}

function frontmatterOf(markdown: string): Record<string, unknown> {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(markdown);
  if (!match) throw new Error("sin frontmatter");
  return parse(match[1]!) as Record<string, unknown>;
}

describe("nombre de la skill (NEXO-SKILL-005)", () => {
  it.each(["a", "pdf", "revisar-contratos", "v2-resumen-semanal", "a".repeat(64)])("acepta %s", (name) => {
    expect(validateSkillName(name)).toBeNull();
  });

  it.each([
    ["vacío", ""],
    ["65 caracteres", "a".repeat(65)],
    ["mayúsculas", "Revisar"],
    ["tildes", "revisión"],
    ["espacios", "revisar contratos"],
    ["guion inicial", "-revisar"],
    ["guion final", "revisar-"],
    ["dos guiones seguidos", "revisar--contratos"],
    ["guion bajo", "revisar_contratos"],
  ])("rechaza %s", (_case, name) => {
    expect(validateSkillName(name)).toEqual(expect.any(String));
  });
});

describe("descripción de la skill (NEXO-SKILL-006)", () => {
  it("acepta de 1 a 1024 caracteres", () => {
    expect(validateSkillDescription("x")).toBeNull();
    expect(validateSkillDescription("x".repeat(1024))).toBeNull();
  });

  it("rechaza vacía, solo espacios o más de 1024 caracteres, con el límite en el mensaje", () => {
    expect(validateSkillDescription("")).toEqual(expect.any(String));
    expect(validateSkillDescription("   \n ")).toEqual(expect.any(String));
    expect(validateSkillDescription("x".repeat(1025))).toContain("1024");
  });
});

describe("validación del borrador", () => {
  it("bloquea la exportación con errores asociados al campo y conserva el texto", () => {
    const invalid = draft({ name: "Mal Nombre", description: "" });
    const issues = validateSkillDraft(invalid);
    expect(issues.map((issue) => [issue.field, issue.level])).toEqual(expect.arrayContaining([["name", "error"], ["description", "error"]]));
    expect(hasBlockingIssues(issues)).toBe(true);
    expect(invalid.name).toBe("Mal Nombre");
    expect(() => serializeSkillMarkdown(invalid)).toThrow(ValidationError);
  });

  it("advierte sin bloquear si ninguna sección tiene contenido", () => {
    const issues = validateSkillDraft(draft());
    expect(issues).toEqual([expect.objectContaining({ field: "sections", level: "warning" })]);
    expect(hasBlockingIssues(issues)).toBe(false);
    expect(serializeSkillMarkdown(draft())).toBe(
      '---\nname: "revisar-contratos"\ndescription: "Revisa contratos y señala cláusulas de riesgo. Úsala al recibir un contrato."\n---\n',
    );
  });

  it("bloquea una sección incluida de más de 4000 caracteres, pero no si está omitida", () => {
    expect(hasBlockingIssues(validateSkillDraft(draft({}, { examples: { text: "x".repeat(4001) } })))).toBe(true);
    expect(hasBlockingIssues(validateSkillDraft(draft({}, { examples: { text: "x".repeat(4001), status: "omitted" } })))).toBe(false);
  });
});

describe("SKILL.md (NEXO-SKILL-003, NEXO-SKILL-004)", () => {
  it("escribe los encabezados en orden fijo y omite secciones omitidas o vacías", () => {
    const markdown = serializeSkillMarkdown(draft({}, {
      constraints: { text: "No inventes cláusulas." },
      purpose: { text: "Detectar riesgos en contratos." },
      examples: { text: "Texto que no debe salir.", status: "omitted" },
      activation: { text: "   \n  " },
      instructions: { text: "1. Lee el contrato.\n2. Marca cláusulas." },
    }));
    expect(markdown).toBe([
      "---",
      'name: "revisar-contratos"',
      'description: "Revisa contratos y señala cláusulas de riesgo. Úsala al recibir un contrato."',
      "---",
      "",
      "# Purpose",
      "",
      "Detectar riesgos en contratos.",
      "",
      "# Instructions",
      "",
      "1. Lee el contrato.",
      "2. Marca cláusulas.",
      "",
      "# Constraints",
      "",
      "No inventes cláusulas.",
      "",
    ].join("\n"));
    expect(markdown).not.toContain("# Examples");
    expect(markdown).not.toContain("# When to use");
    expect(markdown).not.toContain("Texto que no debe salir");
  });

  it("es determinista: el mismo borrador produce el mismo texto", () => {
    const value = draft({}, { purpose: { text: "Uno" }, outputFormat: { text: "Tabla" } });
    expect(serializeSkillMarkdown(value)).toBe(serializeSkillMarkdown(structuredClone(value)));
  });

  it("conserva la sangría del código, quita líneas vacías al borde y normaliza CRLF", () => {
    const markdown = serializeSkillMarkdown(draft({}, { examples: { text: "\r\n\r\n    const x = 1;\r\n    return x;  \r\n\r\n" } }));
    expect(markdown).toContain("# Examples\n\n    const x = 1;\n    return x;\n");
    expect(markdown).not.toContain("\r");
  });

  it.each([
    ["comillas y dos puntos", 'Usa "comillas": siempre'],
    ["almohadilla", "Resume # no es comentario"],
    ["separador de frontmatter", "línea\n---\nname: otro"],
    ["saltos de línea", "Primera línea\nSegunda línea"],
    ["barra invertida", "C:\\ruta\\archivo"],
    ["indicadores YAML al inicio", "- [lista] & *ancla ! etiqueta | > % @ `"],
    ["valores que YAML convertiría de tipo", "true"],
    ["Unicode", "Resumen en español, 日本語 y emoji 🚀"],
    ["controles y separadores Unicode", "a\u0001b\u007Fc\u0085d\u2028e\uFEFF"],
  ])("el frontmatter sigue siendo YAML válido con %s", (_case, description) => {
    const markdown = serializeSkillMarkdown(draft({ description }));
    const meta = frontmatterOf(markdown);
    expect(meta).toEqual({ name: "revisar-contratos", description: description.trim() });
    expect(markdown.split("\n---\n")).toHaveLength(2);
  });

  it("sustituye sustitutos UTF-16 sueltos en lugar de producir YAML inválido", () => {
    expect(yamlQuoted("a\uD800b")).toBe('"a\uFFFDb"');
    expect(frontmatterOf(serializeSkillMarkdown(draft({ description: "x\uDC00y" }))).description).toBe("x\uFFFDy");
  });

  it("un texto de sección que parece frontmatter no altera los metadatos", () => {
    const markdown = serializeSkillMarkdown(draft({}, { purpose: { text: "---\nname: hackeado\n---" } }));
    expect(frontmatterOf(markdown)).toEqual({ name: "revisar-contratos", description: expect.any(String) });
  });

  it("cubre las seis secciones del contrato", () => {
    expect(SKILL_SECTION_KEYS).toEqual(["purpose", "activation", "instructions", "outputFormat", "examples", "constraints"]);
  });
});

describe("herramientas y buenas prácticas (NEXO-SKILL-018 y 021)", () => {
  it("cada herramienta trae su documentación oficial y, salvo «Otra», reglas propias", () => {
    for (const target of SKILL_TARGETS) {
      const { docs, practices } = skillTool(target);
      expect(new URL(docs.url).protocol).toBe("https:");
      expect(practices.length > 0).toBe(target !== "other");
    }
    expect(SKILL_PRACTICES_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Set(COMMON_SKILL_PRACTICES).size).toBe(COMMON_SKILL_PRACTICES.length);
  });

  it("Claude Code no admite su marca en el nombre; las demás sí", () => {
    expect(validateSkillName("ayuda-claude", "claude-code")).toContain("claude");
    expect(validateSkillName("guia-anthropic", "claude-code")).toContain("anthropic");
    expect(validateSkillName("ayuda-claude", "codex")).toBeNull();
    expect(hasBlockingIssues(validateSkillDraft(draft({ name: "ayuda-claude" }), "claude-code"))).toBe(true);
    expect(hasBlockingIssues(validateSkillDraft(draft({ name: "ayuda-claude" }), "gemini"))).toBe(false);
  });

  it("dice cómo llamar a la skill solo si se sabe", () => {
    expect(SKILL_TARGETS.map((target) => skillInvocation(target, "pdf"))).toEqual(["/pdf", "$pdf", "/pdf", null]);
    expect(skillInvocation("codex", "")).toBe("$<nombre>");
  });

  it("con «Otra» usa el nombre que escribió la persona", () => {
    expect(skillToolLabel("other", "  Mi agente ")).toBe("Mi agente");
    expect(skillToolLabel("other", "  ")).toBe("Otra");
    expect(skillToolLabel("codex", "Mi agente")).toBe("Codex");
  });
});

describe("destinos de instalación (NEXO-SKILL-008)", () => {
  it("cada destino tiene etiqueta y rutas de usuario y de proyecto con el nombre", () => {
    expect(SKILL_TARGETS).toEqual(["claude-code", "codex", "gemini", "other"]);
    expect(skillInstallPaths("claude-code", "pdf")).toEqual({ user: ["~/.claude/skills/pdf/SKILL.md"], project: [".claude/skills/pdf/SKILL.md"] });
    expect(skillInstallPaths("codex", "pdf")).toEqual({ user: ["~/.agents/skills/pdf/SKILL.md"], project: [".agents/skills/pdf/SKILL.md"] });
    expect(skillInstallPaths("gemini", "pdf")).toEqual({ user: ["~/.gemini/config/skills/pdf/SKILL.md", "~/.agents/skills/pdf/SKILL.md"], project: [".agents/skills/pdf/SKILL.md"] });
    expect(skillInstallPaths("other", "pdf").project).toEqual([".agents/skills/pdf/SKILL.md"]);
    for (const target of SKILL_TARGETS) expect(skillToolLabel(target).length).toBeGreaterThan(0);
  });

  it("muestra un marcador mientras no hay nombre y reconoce solo destinos conocidos", () => {
    expect(skillInstallPaths("codex", "").user).toEqual(["~/.agents/skills/<nombre>/SKILL.md"]);
    expect(isSkillTarget("codex")).toBe(true);
    expect(isSkillTarget("cursor")).toBe(false);
    expect(isSkillTarget(undefined)).toBe(false);
  });
});
