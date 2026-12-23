import type { Metadata } from "next";

import { requirePageAccess } from "../page-access";
import { SkillWorkspace } from "./skill-workspace";

export const metadata: Metadata = { title: "Creador de skills · Nexo" };

/**
 * Creador de Agent Skills (SPEC-SKILL-001): de una idea a un `SKILL.md`
 * descargable. No guarda nada; el borrador vive en esta página.
 */
export default async function SkillsPage() {
  await requirePageAccess("/skills");
  return <SkillWorkspace />;
}
