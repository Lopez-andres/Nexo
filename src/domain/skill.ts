import { ValidationError } from "./errors";

/**
 * Borrador de una Agent Skill (SPEC-SKILL-001). Vive solo en la sesión del
 * usuario: no hay persistencia. El archivo sigue el estándar abierto Agent
 * Skills: frontmatter con `name` y `description`, y un cuerpo Markdown.
 */

export const SKILL_SECTION_KEYS = ["purpose", "activation", "instructions", "outputFormat", "examples", "constraints"] as const;
export type SkillSectionKey = (typeof SKILL_SECTION_KEYS)[number];

/** Encabezados del archivo, en el orden fijo del contrato. */
export const SKILL_SECTION_HEADINGS: Readonly<Record<SkillSectionKey, string>> = {
  purpose: "Purpose",
  activation: "When to use",
  instructions: "Instructions",
  outputFormat: "Output format",
  examples: "Examples",
  constraints: "Constraints",
};

export const SKILL_SECTION_STATUSES = ["provided", "inferred", "answered", "omitted", "missing"] as const;
export type SkillSectionStatus = (typeof SKILL_SECTION_STATUSES)[number];

export const SKILL_NAME_MAX = 64;
export const SKILL_DESCRIPTION_MAX = 1024;
export const SKILL_IDEA_MAX = 12_000;
export const SKILL_SECTION_MAX = 4000;
export const SKILL_VARIANTS_MAX = 5;

const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface SkillSection {
  readonly text: string;
  readonly status: SkillSectionStatus;
}

export interface SkillDraft {
  readonly name: string;
  readonly description: string;
  readonly sections: Readonly<Record<SkillSectionKey, SkillSection>>;
}

export type SkillIssueField = "name" | "description" | SkillSectionKey | "sections";

export interface SkillIssue {
  readonly field: SkillIssueField;
  readonly level: "error" | "warning";
  readonly message: string;
}

export function isSkillSectionKey(value: unknown): value is SkillSectionKey {
  return typeof value === "string" && (SKILL_SECTION_KEYS as readonly string[]).includes(value);
}

export function emptySkillSections(): Record<SkillSectionKey, SkillSection> {
  return Object.fromEntries(SKILL_SECTION_KEYS.map((key) => [key, { text: "", status: "missing" }])) as Record<SkillSectionKey, SkillSection>;
}

/** Mensaje de error del nombre, o `null` si cumple el estándar. */
export function validateSkillName(name: string): string | null {
  if (name.length === 0) return "Escribe un nombre para la skill.";
  if (name.length > SKILL_NAME_MAX) return `El nombre admite como máximo ${SKILL_NAME_MAX} caracteres (tiene ${name.length}).`;
  if (!NAME_PATTERN.test(name)) {
    return "Usa solo minúsculas sin tildes, números y guiones; sin guion al inicio, al final ni dos seguidos (por ejemplo, revisar-contratos).";
  }
  return null;
}

/** Mensaje de error de la descripción, o `null` si cumple el estándar. */
export function validateSkillDescription(description: string): string | null {
  if (description.trim().length === 0) return "Escribe una descripción que diga qué hace la skill y cuándo usarla.";
  if (description.length > SKILL_DESCRIPTION_MAX) {
    return `La descripción admite como máximo ${SKILL_DESCRIPTION_MAX} caracteres (tiene ${description.length}).`;
  }
  return null;
}

/** Contenido que se escribirá para la sección, o `null` si no se incluye. */
function includedText(section: SkillSection): string | null {
  if (section.status === "omitted") return null;
  const text = trimBlankLines(section.text.replaceAll("\r\n", "\n"));
  return text.length > 0 ? text : null;
}

/**
 * Quita líneas en blanco al principio y espacios al final, sin tocar la
 * sangría de la primera línea con contenido (puede ser código).
 */
function trimBlankLines(text: string): string {
  let start = 0;
  let lineStart = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === "\n") { start = i + 1; lineStart = start; continue; }
    if (char !== " " && char !== "\t") { start = lineStart; break; }
    start = text.length;
  }
  let end = text.length;
  while (end > start && /\s/.test(text[end - 1]!)) end--;
  return text.slice(start, end);
}

export function validateSkillDraft(draft: SkillDraft): SkillIssue[] {
  const issues: SkillIssue[] = [];
  const nameError = validateSkillName(draft.name);
  if (nameError) issues.push({ field: "name", level: "error", message: nameError });
  const descriptionError = validateSkillDescription(draft.description);
  if (descriptionError) issues.push({ field: "description", level: "error", message: descriptionError });
  for (const key of SKILL_SECTION_KEYS) {
    const length = draft.sections[key].text.length;
    if (draft.sections[key].status !== "omitted" && length > SKILL_SECTION_MAX) {
      issues.push({ field: key, level: "error", message: `La sección «${SKILL_SECTION_HEADINGS[key]}» admite como máximo ${SKILL_SECTION_MAX} caracteres (tiene ${length}).` });
    }
  }
  if (SKILL_SECTION_KEYS.every((key) => includedText(draft.sections[key]) === null)) {
    issues.push({ field: "sections", level: "warning", message: "Ninguna sección tiene contenido: la skill solo tendrá nombre y descripción." });
  }
  return issues;
}

export function hasBlockingIssues(issues: readonly SkillIssue[]): boolean {
  return issues.some((issue) => issue.level === "error");
}

/**
 * Cadena YAML entre comillas dobles. Parte de una cadena JSON (escapa
 * comillas, barras, saltos de línea y controles C0) y escapa además lo que
 * YAML no admite sin escapar: DEL, controles C1, separadores Unicode de
 * línea y párrafo, BOM y sustitutos sueltos (estos se reemplazan por U+FFFD).
 */
export function yamlQuoted(value: string): string {
  const wellFormed = value.replaceAll(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD");
  return JSON.stringify(wellFormed).replaceAll(/[\u007F-\u009F\u2028\u2029\uFEFF]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

/**
 * Serializa el borrador como `SKILL.md`, siempre igual para el mismo
 * borrador. `name` y `description` se escriben como cadenas YAML entre
 * comillas dobles, así ningún texto del usuario puede romper el frontmatter
 * ni cambiar de tipo.
 */
export function serializeSkillMarkdown(draft: SkillDraft): string {
  const blocking = validateSkillDraft(draft).find((issue) => issue.level === "error");
  if (blocking) throw new ValidationError(blocking.field, blocking.message);

  const frontmatter = ["---", `name: ${yamlQuoted(draft.name)}`, `description: ${yamlQuoted(draft.description.trim())}`, "---"].join("\n");
  const body = SKILL_SECTION_KEYS.flatMap((key) => {
    const text = includedText(draft.sections[key]);
    return text === null ? [] : [`# ${SKILL_SECTION_HEADINGS[key]}\n\n${text}`];
  });
  return body.length === 0 ? `${frontmatter}\n` : `${frontmatter}\n\n${body.join("\n\n")}\n`;
}
