"use client";

import { useEffect, useRef, useState } from "react";

import {
  SKILL_DESCRIPTION_MAX, SKILL_IDEA_MAX, SKILL_NAME_MAX, SKILL_SECTION_MAX, SKILL_VARIANTS_MAX,
  validateSkillDescription, validateSkillName, type SkillSectionKey,
} from "@/domain/skill";
import { composeSkillAnswer } from "@/domain/skill-answers";
import { skillInstallPaths, skillInvocation } from "@/domain/skill-practices";

import { Banner } from "../_components/banner";
import { LoadingPanel, Spinner } from "../_components/loading-panel";
import { playSound } from "../_components/sounds";
import styles from "../_components/studio.module.css";
import { STEP_LABELS } from "./skill-labels";
import { SKILL_STEPS, nextStep, previousStep, shownTool, skillFile, type SkillSession, type SkillSessionState } from "./skill-session";

interface Props {
  readonly session: SkillSession;
  readonly state: SkillSessionState;
}

const ORIGIN_LABELS = { provided: "Tomada de tu idea", inferred: "Propuesta por la IA", missing: "Falta en tu idea" } as const;
const STATE_LABELS = { pending: "Pendiente", done: "Lista", omitted: "Omitida" } as const;

/** Panel izquierdo del creador de skills: una sección, el nombre o cómo instalarla. */
export function SkillPane({ session, state }: Props) {
  const { step, operation } = state;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const lastStep = useRef(step);

  // Al avanzar con los botones, y al terminar de crearla, el foco pasa al nuevo contenido.
  useEffect(() => {
    if (moveFocus.current || (step === "result" && lastStep.current !== "result")) headingRef.current?.focus({ preventScroll: true });
    moveFocus.current = false;
    lastStep.current = step;
  }, [step]);

  if (operation?.kind === "analyze") {
    return <div className={styles.paneScroll}><LoadingPanel kind="skills.analyze" startedAt={operation.startedAt} skeleton /></div>;
  }

  const move = (sound: "next" | "back", action: () => void) => () => {
    moveFocus.current = true;
    playSound(sound);
    action();
  };
  const previous = previousStep(state, step);
  const back = previous && <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={move("back", () => session.back())} disabled={operation !== null}>Atrás</button>;

  if (step === "result") return <InstallGuide state={state} headingRef={headingRef} back={back} />;
  if (step === "meta") {
    return (
      <>
        <div key="meta" className={styles.paneScroll}><MetaFields session={session} state={state} headingRef={headingRef} /></div>
        <div className={styles.stepnav}>
          {back}
          <span className={styles.grow} />
          <button type="button" className={styles.btn} onClick={() => void session.shape()} disabled={operation !== null}>
            {operation?.kind === "shape" && <Spinner />}{state.shaped ? "Crear de nuevo" : "Crear skill"}
          </button>
        </div>
      </>
    );
  }

  const answer = state.answers[step];
  const pending = SKILL_STEPS.filter((key): key is SkillSectionKey => key !== "meta" && state.answers[key].state === "pending" && state.answers[key].origin !== "provided").length;
  const length = composeSkillAnswer(answer).length;
  return (
    <>
      <div key={step} className={styles.paneScroll}>
        <p className={styles.statusLine}>
          Paso {SKILL_STEPS.indexOf(step) + 1} de {SKILL_STEPS.length} · {pending === 0 ? "no falta nada por definir" : pending === 1 ? "falta 1 por definir" : `faltan ${pending} por definir`}
        </p>
        <h2 ref={headingRef} tabIndex={-1}>{STEP_LABELS[step]}</h2>
        <p className={styles.hint}>{ORIGIN_LABELS[answer.origin]} · {STATE_LABELS[answer.state]}</p>
        <p className={styles.q}>{answer.question}</p>
        {answer.origin !== "missing" && <AnswerText session={session} step={step} text={answer.text} label="Texto detectado (puedes editarlo)" disabled={operation !== null} />}
        {answer.options.length > 0 && (
          <fieldset className={styles.opts} disabled={operation !== null}>
            <legend className={styles.hint}>{answer.origin === "missing" ? "Elige una o varias, o escribe la tuya." : "Puedes sumarle una o varias."}</legend>
            {answer.options.map((option) => (
              <label key={option} className={styles.opt}>
                <input
                  type="checkbox"
                  checked={answer.selected.includes(option)}
                  onChange={(event) => session.editAnswer({ selected: answer.options.filter((item) => (item === option ? event.target.checked : answer.selected.includes(item))) })}
                />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
        )}
        {answer.origin === "missing" && <AnswerText session={session} step={step} text={answer.text} label="Tu respuesta (opcional)" disabled={operation !== null} />}
        {length > SKILL_SECTION_MAX && <p className={styles.fieldError} role="alert">La sección admite como máximo {SKILL_SECTION_MAX.toLocaleString("es")} caracteres (tiene {length.toLocaleString("es")}).</p>}
        <Banner message={state.panelMessage} />
        {step === "purpose" && <IdeaAgain session={session} state={state} />}
      </div>
      <div className={styles.stepnav}>
        {back}
        <span className={styles.grow} />
        <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={move("next", () => session.next("skip"))} disabled={operation !== null}>Omitir</button>
        <button type="button" className={styles.btn} onClick={move("next", () => session.next("next"))} disabled={operation !== null}>
          {nextStep(state, step) === "meta" ? "Ir al nombre" : "Siguiente"}
        </button>
      </div>
    </>
  );
}

function AnswerText({ session, step, text, label, disabled }: { readonly session: SkillSession; readonly step: SkillSectionKey; readonly text: string; readonly label: string; readonly disabled: boolean }) {
  return (
    <div className={styles.custom}>
      <label className={styles.lab} htmlFor={`answer-${step}`}>{label}</label>
      <textarea
        id={`answer-${step}`}
        className={styles.textarea}
        rows={Math.min(8, Math.max(3, text.split("\n").length))}
        maxLength={Math.max(SKILL_SECTION_MAX, text.length)}
        value={text}
        onChange={(event) => session.editAnswer({ text: event.target.value })}
        placeholder="Escribe la tuya si ninguna opción encaja"
        disabled={disabled}
      />
    </div>
  );
}

function IdeaAgain({ session, state }: Props) {
  return (
    <details className={styles.details}>
      <summary>Tu idea</summary>
      <div>
        <label className={styles.srOnly} htmlFor="skill-idea">Idea de la skill</label>
        <textarea id="skill-idea" className={styles.textarea} rows={4} maxLength={SKILL_IDEA_MAX} value={state.idea} onChange={(event) => session.setIdea(event.target.value)} />
        <div className={styles.actions}>
          <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void session.analyze()} disabled={state.operation !== null}>Analizar de nuevo</button>
          <span className={styles.hint}>Lo que ya respondiste u omitiste no se reemplaza.</span>
        </div>
      </div>
    </details>
  );
}

function MetaFields({ session, state, headingRef }: Props & { readonly headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const { name, description, variants, operation, target } = state;
  const [count, setCount] = useState(3);
  const [choice, setChoice] = useState<string | null>(null);
  const nameError = name ? validateSkillName(name, target) : null;
  const descriptionError = description ? validateSkillDescription(description) : null;
  const shaping = operation?.kind === "shape";
  return (
    <>
      <p className={styles.statusLine}>Paso {SKILL_STEPS.length} de {SKILL_STEPS.length}</p>
      <h2 ref={headingRef} tabIndex={-1}>Nombre y descripción</h2>
      <p className={styles.hint}>Con estos dos datos la herramienta decide cuándo usar la skill. Al crearla, la IA suma aquí los activadores.</p>
      <div className={styles.field}>
        <label className={styles.lab} htmlFor="skill-name">Nombre</label>
        <input
          id="skill-name"
          className={styles.input}
          type="text"
          value={name}
          onChange={(event) => session.setMeta({ name: event.target.value })}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? "skill-name-error skill-name-count" : "skill-name-count"}
          disabled={shaping}
        />
        <p id="skill-name-count" className={styles.hint}>Minúsculas, números y guiones · {name.length}/{SKILL_NAME_MAX}</p>
        {nameError && <p id="skill-name-error" className={styles.fieldError} role="alert">{nameError}</p>}
      </div>
      <div className={styles.field}>
        <label className={styles.lab} htmlFor="skill-description">Descripción</label>
        <textarea
          id="skill-description"
          className={styles.textarea}
          rows={4}
          value={description}
          onChange={(event) => session.setMeta({ description: event.target.value })}
          aria-invalid={descriptionError ? true : undefined}
          aria-describedby={descriptionError ? "skill-description-error skill-description-count" : "skill-description-count"}
          disabled={shaping}
        />
        <p id="skill-description-count" className={styles.hint}>Qué hace y cuándo usarla · {description.length}/{SKILL_DESCRIPTION_MAX}</p>
        {descriptionError && <p id="skill-description-error" className={styles.fieldError} role="alert">{descriptionError}</p>}
      </div>
      {operation?.kind === "describe" ? <LoadingPanel kind="skills.describe" startedAt={operation.startedAt} /> : variants ? (
        <>
          <fieldset className={styles.opts}>
            <legend className={styles.hint}>Elige una para reemplazar la descripción actual.</legend>
            {variants.map((variant) => (
              <label key={variant} className={styles.opt}>
                <input type="radio" name="description-variant" checked={choice === variant} onChange={() => setChoice(variant)} />
                <span>{variant}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.actions}>
            <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={() => session.useVariant(choice!)} disabled={!choice || !variants.includes(choice) || shaping}>Usar esta descripción</button>
            <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => session.discardVariants()} disabled={shaping}>Descartar</button>
          </div>
        </>
      ) : (
        <div className={styles.inline}>
          <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void session.describe(count)} disabled={operation !== null}>Proponer otras descripciones</button>
          <label className={styles.srOnly} htmlFor="variant-count">Cuántas descripciones</label>
          <select id="variant-count" className={styles.select} value={count} onChange={(event) => setCount(Number(event.target.value))} disabled={operation !== null}>
            {Array.from({ length: SKILL_VARIANTS_MAX }, (_, index) => index + 1).map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </div>
      )}
      <Banner message={state.panelMessage} />
    </>
  );
}

/** Dónde guardar el archivo y cómo llamarla (NEXO-SKILL-008 y 021). */
function InstallGuide({ state, headingRef, back }: { readonly state: SkillSessionState; readonly headingRef: React.RefObject<HTMLHeadingElement | null>; readonly back: React.ReactNode }) {
  const { draft, markdown } = skillFile(state);
  const tool = shownTool(state);
  const name = validateSkillName(draft.name) === null ? draft.name : "";
  const paths = skillInstallPaths(tool.target, name);
  const invocation = skillInvocation(tool.target, name);
  return (
    <>
      <div key="result" className={`${styles.paneScroll} ${styles.paths}`}>
        <h2 ref={headingRef} tabIndex={-1}>{state.shaped ? "Tu skill está lista" : `Dónde instalarla en ${tool.label}`}</h2>
        <p className={styles.q}>
          {markdown === null
            ? "Cuando tenga nombre y descripción, descarga el archivo y guárdalo en una de estas rutas."
            : `Descarga el archivo desde la hoja y guárdalo como SKILL.md en una carpeta llamada ${name}.`}
        </p>
        <h3>Para todos tus proyectos</h3>
        <ul>{paths.user.map((path) => <li key={path}><code>{path}</code></li>)}</ul>
        <h3>Solo para un proyecto</h3>
        <ul>{paths.project.map((path) => <li key={path}><code>{path}</code></li>)}</ul>
        <h3>Cómo usarla</h3>
        <p className={styles.hint}>
          {tool.label} la activa sola cuando tu petición encaja con la descripción.
          {invocation && <> También puedes llamarla con <code>{invocation}</code>.</>}
        </p>
        <p className={styles.hint}>Si quieres cambiar algo, abre su paso en la franja. Pruébala con dos o tres peticiones reales antes de compartirla.</p>
      </div>
      <div className={styles.stepnav}>{back}<span className={styles.grow} /></div>
    </>
  );
}
