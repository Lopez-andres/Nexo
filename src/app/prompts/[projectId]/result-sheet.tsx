"use client";

import type { RefObject } from "react";

import type { PromptSectionKey } from "@/domain/prompt-analysis";

import styles from "../../_components/studio.module.css";
import { PromptText } from "./prompt-text";
import { Banner, PaneLoad, type Busy, type Msg } from "./studio-parts";

export interface VersionView {
  readonly source: "manual" | "guided";
  readonly number: number;
  readonly content: string;
  readonly createdAtIso: string;
  readonly createdAtLabel: string;
}

/** Propuesta de la IA que espera confirmación en la hoja (Ajuste libre). */
export interface PendingResult {
  readonly content: string;
  readonly summary: string;
  readonly sourceVersionNumber: number;
}

interface Props {
  readonly versions: readonly VersionView[];
  readonly viewNumber: number | null;
  readonly onView: (number: number | null) => void;
  readonly pending: PendingResult | null;
  readonly onPendingContent: (content: string) => void;
  readonly onSavePending: () => void;
  readonly onDiscardPending: () => void;
  readonly editing: string | null;
  readonly editError: string | null;
  readonly editorRef: RefObject<HTMLTextAreaElement | null>;
  readonly onEditing: (content: string | null) => void;
  readonly onSaveEdit: () => void;
  readonly busy: Busy | null;
  readonly message: Msg | null;
  readonly baseText: string;
  readonly onHeading: (key: PromptSectionKey) => void;
  readonly copying: boolean;
  readonly onExport: (action: "copy" | "download") => void;
  readonly adjustment: string;
  readonly onAdjustment: (value: string) => void;
  readonly onAdjust: () => void;
}

const SOURCE_LABEL = { manual: "manual", guided: "guiada" } as const;

/**
 * Hoja del resultado (NEXO-UI-007 a 009): una sola superficie para ver
 * versiones, revisar lo que falta confirmar, editar a mano, copiar y descargar.
 */
export function ResultSheet(props: Props) {
  const { versions, pending, editing, busy } = props;
  const active = versions.at(-1) ?? null;
  const shown = props.viewNumber === null ? active : versions.find((version) => version.number === props.viewNumber) ?? active;
  const viewingActive = shown?.number === active?.number;
  const disabled = busy !== null;
  const stalePending = pending !== null && active !== null && pending.sourceVersionNumber !== active.number;
  const generating = busy === "adjust" || busy === "preview" || busy === "rewrite";

  const title = pending
    ? "Propuesta sin guardar"
    : editing !== null ? "Editando a mano" : "Tu prompt";

  return (
    <section className={styles.sheet} aria-labelledby="sheet-title">
      <div className={styles.sheetHead}>
        <h2 id="sheet-title">{title}</h2>
        <div className={styles.sheetCtrl}>
          {!pending && editing === null && active && (
            <>
              <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={() => props.onExport("copy")} disabled={props.copying}>
                {props.copying ? "Copiando…" : "Copiar"}
              </button>
              <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => props.onExport("download")} aria-label="Descargar .md">Descargar</button>
              <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => props.onEditing(active.content)} disabled={disabled}>Editar</button>
            </>
          )}
          <label className={styles.srOnly} htmlFor="version-select">Versión</label>
          <select
            id="version-select"
            className={styles.select}
            value={shown?.number ?? ""}
            onChange={(event) => {
              const number = Number(event.target.value);
              props.onView(number === active?.number ? null : number);
            }}
            disabled={pending !== null || editing !== null || versions.length === 0}
          >
            {[...versions].reverse().map((version) => (
              <option key={version.number} value={version.number}>
                v{version.number} · {version.number === active?.number ? "activa" : `${SOURCE_LABEL[version.source]} · ${version.createdAtLabel}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.sheetScroll}>
        {generating && <PaneLoad text={busy === "adjust" ? "Escribiendo la propuesta…" : "Escribiendo tu prompt…"} sub={busy === "adjust" ? undefined : "La IA desarrolla tus respuestas en un prompt completo. Puede tardar un minuto."} />}
        {generating && <div className={styles.skel} aria-hidden="true"><i /><i /><i /><i /><i /></div>}

        {!generating && pending && (
          <>
            <label className={styles.srOnly} htmlFor="proposal-content">Contenido propuesto</label>
            <textarea
              id="proposal-content"
              className={`${styles.textarea} ${styles.sheetEditor}`}
              value={pending.content}
              onChange={(event) => props.onPendingContent(event.target.value)}
              disabled={disabled}
            />
          </>
        )}
        {!generating && !pending && editing !== null && (
          <>
            <label className={styles.srOnly} htmlFor="version-content">Contenido de la versión</label>
            <textarea
              id="version-content"
              ref={props.editorRef}
              className={`${styles.textarea} ${styles.sheetEditor}`}
              value={editing}
              onChange={(event) => props.onEditing(event.target.value)}
              aria-invalid={props.editError ? true : undefined}
              aria-describedby={props.editError ? "version-content-error" : undefined}
              disabled={disabled}
            />
            {props.editError && <p id="version-content-error" className={styles.fieldError} role="alert">{props.editError}</p>}
          </>
        )}
        {!generating && !pending && editing === null && shown && (
          <pre className={styles.out} aria-label={`Contenido de v${shown.number}`}><PromptText text={shown.content} onHeading={props.onHeading} /></pre>
        )}

        {pending && !generating && (
          <div className={styles.changes}>
            <strong>Qué cambió</strong>
            {pending.summary}
          </div>
        )}
        {stalePending && <p className={`${styles.banner} ${styles.bannerError}`} role="alert">Esto parte de v{pending.sourceVersionNumber} y la activa ya es v{active?.number}. Copia el texto si lo necesitas y descártalo.</p>}
        {!viewingActive && !pending && editing === null && (
          <p className={`${styles.banner} ${styles.bannerWarn}`}>Estás viendo v{shown?.number}. Copiar, descargar y editar usan la versión activa v{active?.number}.</p>
        )}

        <div className={styles.actions}>
          {pending && (
            <>
              <button type="button" className={styles.btn} onClick={props.onSavePending} disabled={disabled || stalePending || !pending.content.trim()}>
                Confirmar como nueva versión
              </button>
              <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={props.onDiscardPending} disabled={disabled}>
                Descartar propuesta
              </button>
            </>
          )}
          {!pending && editing !== null && (
            <>
              <button type="button" className={styles.btn} onClick={props.onSaveEdit} disabled={disabled || editing === active?.content}>
                {busy === "save" ? "Guardando…" : "Guardar como nueva versión"}
              </button>
              <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => props.onEditing(null)} disabled={disabled}>Cancelar</button>
              <span className={styles.hint}>{editing === active?.content ? "Sin cambios respecto a la versión activa." : "Hay cambios sin guardar."}</span>
            </>
          )}
          {!pending && editing === null && active && !viewingActive && (
            <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => props.onView(null)}>Volver a v{active.number}</button>
          )}
        </div>
        <Banner message={props.message} />

        <details className={styles.details}>
          <summary>Texto base</summary>
          <div>
            <p className={styles.hint}>El prompt con el que creaste el proyecto. Se conserva tal cual.</p>
            <pre className={styles.readonly}>{props.baseText}</pre>
          </div>
        </details>

        <div className={styles.refine}>
          <label className={styles.lab} htmlFor="free-adjustment">Ajuste libre</label>
          <textarea
            id="free-adjustment"
            className={styles.textarea}
            maxLength={2000}
            placeholder="Ej.: hazlo más corto, cambia el tono, agrega un ejemplo"
            value={props.adjustment}
            onChange={(event) => props.onAdjustment(event.target.value)}
            disabled={disabled}
          />
          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.btn} ${styles.ghost}`}
              onClick={props.onAdjust}
              disabled={disabled || !props.adjustment.trim() || pending !== null || editing !== null || !active}
            >
              Refinar con este ajuste
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
