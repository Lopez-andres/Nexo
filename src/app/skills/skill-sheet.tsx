"use client";

import { COMMON_SKILL_PRACTICES, SKILL_PRACTICES_DATE, skillTool } from "@/domain/skill-practices";
import { SKILL_SECTION_KEYS } from "@/domain/skill";

import { Banner } from "../_components/banner";
import { findDataMarkers } from "../_components/data-markers";
import { UndoIcon } from "../_components/icons";
import { LoadingPanel } from "../_components/loading-panel";
import { StepSummary } from "../_components/step-summary";
import styles from "../_components/studio.module.css";
import { TextSheet } from "../_components/text-sheet";
import { createSkillDownload } from "./export";
import { CHANGE_LABELS, summarizeAnswers } from "./skill-labels";
import { shownTool, skillFile, staleReason, type SkillSession, type SkillSessionState } from "./skill-session";
import { ToolSelect } from "./tool-picker";

/**
 * Hoja `SKILL.md` (NEXO-UI-020 a 022, NEXO-SKILL-015 a 020). Es de lectura: se
 * edita en cada paso, para que el encabezado del archivo no se pueda romper.
 */
export function SkillSheet({ session, state }: { readonly session: SkillSession; readonly state: SkillSessionState }) {
  const { operation, shaped } = state;
  const { markdown, issues, draft } = skillFile(state);
  const tool = shownTool(state);
  const stale = staleReason(state);
  const markers = markdown ? findDataMarkers(markdown).length : 0;
  const { practices, docs } = skillTool(tool.target);

  /** El dato se completa en el paso donde quedó; si está en la descripción, en el último. */
  function goComplete() {
    session.goTo(SKILL_SECTION_KEYS.find((key) => draft.sections[key].status !== "omitted" && findDataMarkers(draft.sections[key].text).length > 0) ?? "meta");
  }

  return (
    <TextSheet
      title="SKILL.md"
      textLabel="Contenido de SKILL.md"
      value={markdown ?? ""}
      readOnly
      createDownload={() => {
        session.markDownloaded();
        return createSkillDownload(markdown ?? "");
      }}
      status={<span className={styles.saveState} data-s={shaped ? "saved" : "pending"}>{shaped ? `Moldeada para ${tool.label}` : "Sin moldear"}</span>}
      loading={operation?.kind === "shape" && <LoadingPanel kind="skills.shape" startedAt={operation.startedAt} />}
      onComplete={goComplete}
      footer={<ToolSelect session={session} state={state} />}
    >
      {issues.length > 0 && (
        <ul className={styles.valid} aria-label="Validación">
          {issues.map((issue) => <li key={`${issue.field}-${issue.message}`} data-level={issue.level}><span aria-hidden="true">{issue.level === "error" ? "✕" : "!"}</span>{issue.message}</li>)}
        </ul>
      )}
      <Banner message={state.sheetMessage}>
        {state.sheetMessage?.kind === "error" && (
          <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void session.shape()}>Reintentar</button>
        )}
      </Banner>
      {stale && !operation && (
        <Banner message={{ kind: "warn", text: stale === "tool" ? "Cambiaste de herramienta y sus reglas son otras. Este archivo sigue siendo el anterior." : "Cambiaste tus respuestas. Este archivo todavía no las incluye." }}>
          <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={() => void session.shape()}>Crear de nuevo</button>
        </Banner>
      )}

      <StepSummary items={summarizeAnswers(state.answers)} latest={state.lastResolved} empty="Aquí verás cada decisión a medida que avances.">
        {shaped && (
          <>
            <div className={styles.summaryCard} role="status">
              <span className={styles.summaryMark} aria-hidden="true">✓</span>
              <span className={styles.summaryText}>
                <strong>Qué ajustó la IA</strong>: {shaped.changes.length === 0 ? "nada que contar" : shaped.changes.length === 1 ? "1 cambio" : `${shaped.changes.length} cambios`}
                {markers > 0 && `. ${markers === 1 ? "Queda 1 dato" : `Quedan ${markers} datos`} por completar`}
              </span>
              <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => session.undoShape()} disabled={operation !== null}><UndoIcon />Deshacer</button>
            </div>
            {shaped.changes.length > 0 && (
              <details className={styles.summaryMore}>
                <summary>Ver qué ajustó la IA ({shaped.changes.length})</summary>
                <ul className={styles.changeList}>{shaped.changes.map((change, index) => <li key={index}><span className={styles.tag} data-kind={change.kind}>{CHANGE_LABELS[change.kind]}</span><span>{change.text}</span></li>)}</ul>
              </details>
            )}
            <details className={styles.summaryMore}>
              <summary>Prácticas aplicadas</summary>
              <ul className={styles.practiceList}>{[...practices, ...COMMON_SKILL_PRACTICES].map((practice) => <li key={practice}>{practice.replaceAll("`", "")}</li>)}</ul>
              <p className={styles.hint}>Según <a href={docs.url} target="_blank" rel="noreferrer">{docs.label}</a>, consultado el {SKILL_PRACTICES_DATE}.</p>
            </details>
          </>
        )}
      </StepSummary>
    </TextSheet>
  );
}
