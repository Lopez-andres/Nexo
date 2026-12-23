"use client";

import { MAX_ADJUSTMENT_LENGTH } from "@/domain/prompt-improvement";

import { Banner } from "../../_components/banner";
import { UndoIcon } from "../../_components/icons";
import { LoadingPanel, Spinner } from "../../_components/loading-panel";
import { StepSummary } from "../../_components/step-summary";
import styles from "../../_components/studio.module.css";
import { TextSheet } from "../../_components/text-sheet";
import { SHORTCUTS, withShortcut } from "../adjust-shortcuts";
import { createMarkdownDownload } from "../export";
import type { PromptSession, PromptSessionState, SaveState } from "../prompt-session";
import { summarizeDecisions } from "../section-labels";
import { WordLimit } from "./word-limit";

const SAVE_LABELS: Record<SaveState, string> = {
  saved: "Guardado", pending: "Guardando…", saving: "Guardando…", error: "Sin guardar", empty: "Sin guardar", conflict: "Sin guardar",
};

/**
 * Hoja «Tu prompt» (NEXO-UI-020 a 022, NEXO-PROMPT-601 a 605): el texto se
 * edita aquí mismo y se guarda solo.
 */
export function ResultSheet({ session, state }: { readonly session: PromptSession; readonly state: PromptSessionState }) {
  const { operation, saveState, analysis } = state;
  const writing = operation !== null && operation.kind !== "analyze";
  const items = analysis ? summarizeDecisions(analysis.sections, state.savedDecisions) : [];

  return (
    <TextSheet
      title="Tu prompt"
      textLabel="Texto de tu prompt"
      value={state.text}
      readOnly={writing}
      onChange={(text) => session.edit(text)}
      invalid={saveState === "empty" || saveState === "error"}
      describedBy="save-state"
      createDownload={() => createMarkdownDownload(state.text, state.title)}
      status={<span id="save-state" className={styles.saveState} data-s={saveState}>{SAVE_LABELS[saveState]}</span>}
      loading={writing && <LoadingPanel kind={operation.kind === "write" ? "prompts.write" : "prompts.adjust"} startedAt={operation.startedAt} />}
      footer={<><WordLimit session={session} state={state} /><FreeAdjustment session={session} state={state} /></>}
    >
      {saveState === "conflict" ? (
        <Banner message={{ kind: "warn", text: "Este prompt cambió en otra pestaña. ¿Con qué texto sigues?" }}>
          <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={() => void session.resolveConflict("keep")}>Conservar el mío</button>
          <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void session.resolveConflict("load")}>Cargar lo guardado</button>
        </Banner>
      ) : state.saveError && (
        <Banner message={{ kind: saveState === "empty" ? "warn" : "error", text: state.saveError }}>
          {saveState === "error" && <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void session.flush()}>Reintentar</button>}
        </Banner>
      )}
      <Banner message={state.sheetMessage} />

      <StepSummary items={items} latest={state.lastResolved} empty="Aquí verás cada decisión a medida que avances.">
        {state.changeSummary && (
          <p className={styles.summaryCard} role="status">
            <span className={styles.summaryMark} aria-hidden="true">✓</span>
            <span className={styles.summaryText}><strong>Qué cambió</strong>: {state.changeSummary}</span>
            {state.undo && (
              <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void session.undoLastChange()} disabled={operation !== null}>
                <UndoIcon />Deshacer
              </button>
            )}
          </p>
        )}
      </StepSummary>
    </TextSheet>
  );
}

/** Pedir un cambio con palabras propias; los atajos rellenan el campo. */
function FreeAdjustment({ session, state: { adjustment, operation, text } }: { readonly session: PromptSession; readonly state: PromptSessionState }) {
  return (
    <section className={styles.refine} aria-labelledby="adjust-title">
      <label id="adjust-title" className={styles.lab} htmlFor="free-adjustment">Ajuste libre</label>
      <div className={styles.chips} role="group" aria-label="Atajos de ajuste">
        {SHORTCUTS.map(({ label, text: shortcut }) => (
          <button key={label} type="button" className={styles.chip} onClick={() => session.setAdjustment(withShortcut(adjustment, shortcut))} disabled={operation !== null}>{label}</button>
        ))}
      </div>
      <div className={styles.adjustRow}>
        <textarea
          id="free-adjustment"
          className={styles.textarea}
          rows={1}
          maxLength={MAX_ADJUSTMENT_LENGTH}
          placeholder="Escribe qué quieres cambiar"
          value={adjustment}
          onChange={(event) => session.setAdjustment(event.target.value)}
          disabled={operation !== null}
        />
        <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => void session.adjust()} disabled={operation !== null || !adjustment.trim() || !text.trim()}>
          {operation?.kind === "adjust" && <Spinner />}Aplicar
        </button>
      </div>
    </section>
  );
}
