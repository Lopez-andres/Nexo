/** Descarga del archivo exacto de la vista previa (NEXO-SKILL-009). */
export const SKILL_FILENAME = "SKILL.md";

export function createSkillDownload(markdown: string): { readonly filename: string; readonly blob: Blob } {
  return { filename: SKILL_FILENAME, blob: new Blob([markdown], { type: "text/markdown;charset=utf-8" }) };
}
