"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { SKILL_IDEA_MAX } from "@/domain/skill";

import { Banner } from "../_components/banner";
import { RefreshIcon } from "../_components/icons";
import { LoadingPanel } from "../_components/loading-panel";
import { playSound } from "../_components/sounds";
import { StepTrack } from "../_components/step-track";
import styles from "../_components/studio.module.css";
import { openSkillSession } from "./open-skill-session";
import { STEP_LABELS } from "./skill-labels";
import { SkillPane } from "./skill-pane";
import { SKILL_STEPS, hasUnsavedSkill, skillFile, stepState, type SkillSession, type SkillSessionState } from "./skill-session";
import { SkillSheet } from "./skill-sheet";
import { ToolChoices } from "./tool-picker";

const EXAMPLE_IDEA = "Quiero una skill que revise pull requests de TypeScript: que señale errores de tipos, código duplicado y pruebas faltantes, y deje un resumen corto con lo más grave primero.";

/** Creador de skills en una sola pantalla (SPEC-SKILL-001 y 002, SPEC-UI-002). */
export function SkillWorkspace() {
  const [session] = useState(openSkillSession);
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const restartRef = useRef<HTMLDialogElement>(null);

  // Los errores de la IA ya suenan al terminar la llamada; aquí solo los avisos propios.
  const warns = state.sheetMessage?.kind === "warn" || state.panelMessage?.kind === "warn";
  useEffect(() => { if (warns) playSound("warn"); }, [warns]);

  if (!state.started) return <SkillStart session={session} state={state} />;

  const { step, operation } = state;
  function restart() {
    if (hasUnsavedSkill(state)) restartRef.current?.showModal();
    else session.restart();
  }

  return (
    <main className={styles.studio}>
      <div className={styles.studioHead}>
        <h1>{skillFile(state).draft.name || "Skill sin nombre"}</h1>
        <button type="button" className={styles.restart} onClick={restart}><RefreshIcon />Empezar de nuevo</button>
      </div>

      <StepTrack
        label="Partes de la skill"
        steps={SKILL_STEPS.map((id) => ({ id, label: STEP_LABELS[id], state: stepState(state, id) }))}
        active={step === "result" ? null : step}
        disabled={operation?.kind === "analyze" || operation?.kind === "shape"}
        onSelect={(id) => session.goTo(id)}
      />

      <div className={styles.work}>
        <section className={styles.panel} aria-label="Pasos de la skill" aria-busy={operation !== null}>
          <SkillPane session={session} state={state} />
        </section>
        <SkillSheet session={session} state={state} />
      </div>

      <dialog ref={restartRef} className={styles.dialog} aria-labelledby="restart-title" aria-describedby="restart-description">
        <h2 id="restart-title">¿Empezar de nuevo?</h2>
        <p id="restart-description">Las skills no se guardan en Nexo. Si no la has descargado, esta se pierde.</p>
        <div className={styles.actions}>
          <button type="button" className={styles.btn} onClick={() => { restartRef.current?.close(); session.restart(); }}>Sí, empezar de nuevo</button>
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => restartRef.current?.close()}>Seguir con esta</button>
        </div>
      </dialog>
    </main>
  );
}

function SkillStart({ session, state }: { readonly session: SkillSession; readonly state: SkillSessionState }) {
  const { idea, operation, panelMessage } = state;
  const busy = operation !== null;
  return (
    <main className={styles.hero}>
      <div>
        <h1>Creador de skills</h1>
        <p className={styles.lede}>
          Describe qué debería saber hacer tu agente. Te doy opciones para cada parte y la IA le da forma con las
          buenas prácticas de tu herramienta. No guardo la skill: al final la descargas.
        </p>
      </div>
      <div className={styles.heroCard} aria-busy={busy}>
        <label className={styles.lab} htmlFor="skill-idea">Idea de la skill</label>
        <textarea
          id="skill-idea"
          className={`${styles.textarea} ${styles.base}`}
          maxLength={SKILL_IDEA_MAX}
          placeholder="Ej.: una skill que revise contratos y marque las cláusulas de riesgo."
          value={idea}
          onChange={(event) => session.setIdea(event.target.value)}
          disabled={busy}
        />
        <p className={styles.counter}>{idea.length.toLocaleString("es")}/{SKILL_IDEA_MAX.toLocaleString("es")}</p>
        <ToolChoices session={session} state={state} />
        {/* La carga ocupa el lugar de los botones: así queda a la vista sin desplazarse. */}
        {operation ? <LoadingPanel kind="skills.analyze" startedAt={operation.startedAt} /> : (
          <>
            <div className={styles.actions}>
              <button type="button" className={styles.btn} onClick={() => { if (!idea.trim()) playSound("error"); void session.analyze(); }}>Analizar idea</button>
              <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => session.setIdea(EXAMPLE_IDEA)}>Cargar ejemplo</button>
              <button type="button" className={styles.link} onClick={() => session.startByHand()}>Escribirla a mano</button>
            </div>
            <p className={styles.hint}>La IA solo lee tu idea cuando pulsas «Analizar idea».</p>
          </>
        )}
        <Banner message={panelMessage} />
      </div>
    </main>
  );
}
