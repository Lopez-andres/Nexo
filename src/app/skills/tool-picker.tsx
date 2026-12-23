"use client";

import { SKILL_TARGETS, SKILL_TOOL_NAME_MAX, skillToolLabel, type SkillTarget } from "@/domain/skill-practices";

import styles from "../_components/studio.module.css";
import type { SkillSession, SkillSessionState } from "./skill-session";

interface Props {
  readonly session: SkillSession;
  readonly state: SkillSessionState;
}

/** Herramienta de destino en la entrada, con todas las opciones a la vista. */
export function ToolChoices({ session, state }: Props) {
  const { target, operation } = state;
  return (
    <fieldset className={styles.choices} disabled={operation !== null}>
      <legend>¿Dónde la vas a usar?</legend>
      {SKILL_TARGETS.map((option) => (
        <label key={option} className={styles.choice}>
          <input type="radio" name="skill-target" value={option} checked={target === option} onChange={() => session.setTool({ target: option })} />
          {skillToolLabel(option)}
        </label>
      ))}
      <ToolName session={session} state={state} />
    </fieldset>
  );
}

/** La misma elección en el pie de la hoja, en una línea. */
export function ToolSelect({ session, state }: Props) {
  const { target, operation, step } = state;
  return (
    <section className={styles.refine} aria-label="Herramienta">
      <div className={styles.toolRow}>
        <label className={styles.lab} htmlFor="skill-tool">Herramienta</label>
        <select id="skill-tool" className={styles.select} value={target} onChange={(event) => session.setTool({ target: event.target.value as SkillTarget })} disabled={operation !== null}>
          {SKILL_TARGETS.map((option) => <option key={option} value={option}>{skillToolLabel(option)}</option>)}
        </select>
        <ToolName session={session} state={state} />
        <span className={styles.grow} />
        <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => session.goTo("result")} disabled={operation?.kind === "shape" || step === "result"}>Dónde instalarla</button>
      </div>
    </section>
  );
}

function ToolName({ session, state: { target, toolName, operation } }: Props) {
  if (target !== "other") return null;
  return (
    <input
      className={styles.input}
      type="text"
      aria-label="Nombre de la herramienta (opcional)"
      placeholder="¿Cuál? (opcional)"
      maxLength={SKILL_TOOL_NAME_MAX}
      value={toolName}
      onChange={(event) => session.setTool({ toolName: event.target.value })}
      disabled={operation !== null}
    />
  );
}
