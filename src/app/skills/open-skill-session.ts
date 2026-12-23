import type { ShapedSkill, SkillAnalysis } from "@/domain/skill-analysis";

import { trackAiCall } from "../_components/activity";
import { callAi } from "../_components/ai-call";
import type { SoundName } from "../_components/sounds";
import type { SkillActionResult } from "./handlers";
import { SkillSession, hasUnsavedSkill, type SkillOperation } from "./skill-session";

const DONE_SOUND: Record<SkillOperation, SoundName> = { analyze: "levelup", describe: "coin", shape: "levelup" };

const create = () => new SkillSession({
  analyze: (input) => callAi<SkillActionResult<SkillAnalysis>>("skills", { ...input, action: "analyze" }),
  describe: (input) => callAi<SkillActionResult<string[]>>("skills", { ...input, action: "variants" }),
  shape: (input) => callAi<SkillActionResult<ShapedSkill>>("skills", { ...input, action: "shape" }),
  track: (kind) => trackAiCall("skills", `skills.${kind}`, DONE_SOUND[kind]),
  now: () => Date.now(),
});

let current: SkillSession | null = null;

/** La única skill en curso de esta pestaña. En el servidor no se comparte nada entre peticiones. */
export function openSkillSession(): SkillSession {
  if (typeof window === "undefined") return create();
  if (!current) {
    const session = create();
    // El borrador no se guarda: se avisa antes de cerrar, también desde el otro módulo.
    window.addEventListener("beforeunload", (event) => { if (hasUnsavedSkill(session.getState())) event.preventDefault(); });
    current = session;
  }
  return current;
}
