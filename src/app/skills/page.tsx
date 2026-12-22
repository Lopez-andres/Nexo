import type { Metadata } from "next";

import { SkillWorkspace } from "./skill-workspace";

export const metadata: Metadata = { title: "Creador de skills · Nexo" };

/**
 * Creador de Agent Skills (SPEC-SKILL-001): de una idea a un `SKILL.md`
 * descargable. No guarda nada; el borrador vive en esta página.
 */
export default function SkillsPage() {
  return <SkillWorkspace />;
}
