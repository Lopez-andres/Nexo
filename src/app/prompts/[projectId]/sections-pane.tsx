"use client";

import { useEffect, useRef } from "react";

import { MAX_RESPONSE_WORDS, MAX_SECTION_TEXT_LENGTH, MIN_RESPONSE_WORDS, type SectionDecision } from "@/domain/prompt-draft";

import { Banner } from "../../_components/banner";
import { LoadingPanel, Spinner } from "../../_components/loading-panel";
import { playSound } from "../../_components/sounds";
import styles from "../../_components/studio.module.css";
import type { SectionView } from "../analysis-view";
import {
  hasSectionChange, isAnalysisStale, nextPending, pendingSections, previousAsked,
  type LengthFields, type PromptSession, type PromptSessionState,
} from "../prompt-session";
import { SECTION_LABELS } from "../section-labels";

const STATUS_LABELS = { complete: "Detectada en tu texto", missing: "Falta en tu texto", unclear: "Necesita aclaración" } as const;
const DECISION_LABELS = { pending: "Pendiente", confirmed: "Confirmada", answered: "Respondida", omitted: "Omitida" } as const;

interface Props {
  readonly session: PromptSession;
  readonly state: PromptSessionState;
}

/**
 * Preguntas por sección (NEXO-UI-005 y 006, NEXO-PROMPT-607 y 610). Antes de
 * terminar avanza por lo que falta; después, cambiar una respuesta ajusta solo
 * esa parte del texto.
 */
export function SectionsPane({ session, state }: Props) {
  const { analysis, operation, activeKey } = state;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  // Al avanzar con los botones, el foco pasa a la nueva pregunta para que se lea.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    headingRef.current?.focus({ preventScroll: true });
  }, [activeKey]);

  if (operation?.kind === "analyze") {
    return <div className={styles.paneScroll}><LoadingPanel kind="prompts.analyze" startedAt={operation.startedAt} skeleton /></div>;
  }

  if (!analysis) {
    return (
      <>
        <div className={styles.paneScroll}>
          <h2>Analiza tu prompt</h2>
          <p className={styles.q}>Identifico rol, tarea, audiencia, contexto, tono, formato y ejemplos, y te pregunto solo lo que falte.</p>
          <p className={styles.hint}>El texto se envía al proveedor de IA solo cuando pulsas «Analizar prompt». El análisis no lo cambia.</p>
          <Banner message={state.panelMessage} />
        </div>
        <div className={styles.stepnav}>
          <span className={styles.grow} />
          <button type="button" className={styles.btn} onClick={() => void session.analyze()} disabled={operation !== null}>Analizar prompt</button>
        </div>
      </>
    );
  }

  const index = analysis.sections.findIndex((section) => section.key === activeKey);
  const section = analysis.sections[index]!;
  const decision = state.decisions[index]!;
  const saved = state.savedDecisions[index]!;
  const busy = operation !== null || state.stepping;
  const next = nextPending(state, activeKey);
  const previous = previousAsked(state, activeKey);
  const missing = pendingSections(state).length;

  function step(action: "next" | "skip") {
    if (next) {
      moveFocus.current = true;
      playSound("next");
    }
    void session.step(action);
  }

  function back() {
    if (!previous) return;
    moveFocus.current = true;
    playSound("back");
    session.goTo(previous);
  }

  return (
    <>
      <div key={activeKey} className={styles.paneScroll}>
        <p className={styles.statusLine}>
          {state.finished
            ? "Tu prompt está escrito en la hoja. Si cambias una respuesta, solo se ajusta esa parte."
            : `Paso ${index + 1} de 7 · ${missing === 0 ? "no falta nada por definir" : missing === 1 ? "falta 1 por definir" : `faltan ${missing} por definir`}`}
        </p>
        <h2 id="step-title" ref={headingRef} tabIndex={-1}>{SECTION_LABELS[activeKey]}</h2>
        <p className={styles.hint}>{STATUS_LABELS[section.status]} · {DECISION_LABELS[saved.state]}</p>
        {section.status === "complete"
          ? <p className={styles.sourceText}>{section.text}</p>
          : <p className={styles.q}>{section.question}</p>}
        <Options section={section} decision={decision} disabled={busy} session={session} />
        {activeKey === "format" && <ResponseLength length={state.length} disabled={busy} onChange={(length) => session.editLength(length)} />}
        <Banner message={state.panelMessage} />
        {isAnalysisStale(state) && <Banner message={{ kind: "warn", text: "Cambiaste el texto después del análisis. Puedes seguir con estas preguntas o volver a analizarlo." }} />}
        {(state.finished || isAnalysisStale(state)) && (
          <p className={styles.actions}>
            <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void session.analyze()} disabled={busy}>Volver a analizar</button>
            <span className={styles.hint}>Lee el texto actual y empieza las preguntas de nuevo.</span>
          </p>
        )}
      </div>
      {state.finished ? (
        <div className={styles.stepnav}>
          <span className={styles.grow} />
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => void session.applySection("omit")} disabled={busy || saved.state === "omitted"}>Omitir sección</button>
          <button type="button" className={styles.btn} onClick={() => void session.applySection("answer")} disabled={busy || !hasSectionChange(state)}>
            {operation?.kind === "adjust" && <Spinner />}Aplicar cambio
          </button>
        </div>
      ) : (
        <div className={styles.stepnav}>
          {previous && <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={back} disabled={busy}>Atrás</button>}
          <span className={styles.grow} />
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => step("skip")} disabled={busy}>Omitir</button>
          <button type="button" className={styles.btn} onClick={() => step("next")} disabled={busy}>
            {operation?.kind === "write" && <Spinner />}{next ? "Siguiente" : "Terminar"}
          </button>
        </div>
      )}
    </>
  );
}

function Options({ section, decision, disabled, session }: { readonly section: SectionView; readonly decision: SectionDecision; readonly disabled: boolean; readonly session: PromptSession }) {
  const isComplete = section.status === "complete";
  const { selectedOptions } = decision;
  return (
    <>
      {section.options.length > 0 && (
        <fieldset className={styles.opts} disabled={disabled}>
          <legend className={styles.hint}>Elige una o varias, o escribe la tuya.</legend>
          {section.options.map((option) => (
            <label key={option} className={styles.opt}>
              <input
                type="checkbox"
                checked={selectedOptions.includes(option)}
                onChange={(event) => session.editDecision({
                  selectedOptions: section.options.filter((item) => (item === option ? event.target.checked : selectedOptions.includes(item))),
                })}
              />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className={styles.custom}>
        <label className={styles.lab} htmlFor={`custom-${section.key}`}>{isComplete ? "Editar el texto (opcional)" : "Tu respuesta (opcional)"}</label>
        <textarea
          id={`custom-${section.key}`}
          className={styles.textarea}
          maxLength={MAX_SECTION_TEXT_LENGTH}
          value={(isComplete ? decision.editedText : decision.customText) ?? ""}
          onChange={(event) => session.editDecision(isComplete ? { editedText: event.target.value } : { customText: event.target.value })}
          placeholder={isComplete ? "Déjalo vacío para usar el texto detectado" : "Escribe la tuya si ninguna opción encaja"}
          disabled={disabled}
        />
      </div>
    </>
  );
}

function ResponseLength({ length, disabled, onChange }: { readonly length: LengthFields; readonly disabled: boolean; readonly onChange: (length: LengthFields) => void }) {
  return (
    <details className={styles.details} open={length.maxWords !== "" || undefined}>
      <summary>Extensión de la respuesta</summary>
      <div>
        <label className={styles.lab} htmlFor="max-words">Máximo de palabras (opcional)</label>
        <input
          id="max-words"
          className={styles.input}
          type="number"
          min={MIN_RESPONSE_WORDS}
          max={MAX_RESPONSE_WORDS}
          value={length.maxWords}
          onChange={(event) => onChange({ ...length, maxWords: event.target.value })}
          aria-describedby="max-words-hint"
          disabled={disabled}
        />
        <p id="max-words-hint" className={styles.hint}>Entre {MIN_RESPONSE_WORDS} y {MAX_RESPONSE_WORDS.toLocaleString("es")}. Los modelos cumplen los límites de forma aproximada.</p>
        <label className={styles.opt}>
          <input type="checkbox" checked={length.exclude} onChange={(event) => onChange({ ...length, exclude: event.target.checked })} disabled={disabled} />
          <span>Excluir código, JSON y tablas del conteo</span>
        </label>
      </div>
    </details>
  );
}
