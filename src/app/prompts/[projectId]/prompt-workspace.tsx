"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { saveVersionAction } from "../actions";
import { AnalysisPanel, type AnalysisView } from "./analysis-panel";
import { DraftPanel, type DraftPanelView } from "./draft-panel";
import { SAVE_FAILURE_MESSAGE, validateVersionContent } from "../handlers";
import styles from "../prompts.module.css";

export interface VersionView {
  readonly source: "manual" | "guided";
  readonly number: number;
  readonly content: string;
  readonly createdAtIso: string;
  readonly createdAtLabel: string;
}

interface Props {
  readonly projectId: string;
  readonly baseText: string;
  /** Historial en orden ascendente; la última es la versión activa. */
  readonly versions: readonly VersionView[];
  /** Último análisis persistido, si existe. */
  readonly analysis: AnalysisView | null;
  readonly draftWorkspace: DraftPanelView | null;
}

type Notice = { readonly kind: "success" | "error"; readonly text: string } | null;

export function PromptWorkspaceView({ projectId, baseText, versions, analysis, draftWorkspace }: Props) {
  const router = useRouter();
  const active = versions.at(-1) ?? null;
  const activeContent = active?.content ?? baseText;

  // El borrador vive en el cliente: un fallo de guardado nunca lo borra.
  const [draft, setDraft] = useState(activeContent);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [isPending, startTransition] = useTransition();

  const hasChanges = draft !== activeContent;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    const error = validateVersionContent(draft).content ?? null;
    setFieldError(error);
    if (error || !hasChanges) return;

    startTransition(async () => {
      try {
        const result = await saveVersionAction({
          projectId,
          fromVersionNumber: active?.number ?? null,
          content: draft,
        });
        if (result.ok) {
          setNotice({
            kind: "success",
            text: `Versión v${result.data.versionNumber} guardada. Ahora es la versión activa.`,
          });
          // Vuelve a leer el historial desde la base; el borrador coincide con la nueva versión.
          router.refresh();
        } else if (result.kind === "validation") {
          setFieldError(result.fieldErrors.content ?? null);
        } else {
          setNotice({ kind: "error", text: result.message });
        }
      } catch {
        setNotice({ kind: "error", text: SAVE_FAILURE_MESSAGE });
      }
    });
  }

  return (
    <div className={styles.workspace}>
      <section className={styles.card} aria-labelledby="base-title">
        <div className={styles.cardHeader}>
          <h2 id="base-title">Texto base</h2>
          <span className={styles.tagMuted}>Original · no se modifica</span>
        </div>
        <p className={styles.hint}>
          Es el prompt con el que creaste el proyecto. Se conserva siempre tal cual.
        </p>
        <pre className={styles.readonlyText}>{baseText}</pre>
      </section>

      <section className={styles.card} aria-labelledby="active-title">
        <div className={styles.cardHeader}>
          <h2 id="active-title">Versión activa</h2>
          {active && <span className={styles.tagActive}>v{active.number} · activa</span>}
        </div>
        <p className={styles.hint}>
          Edita el contenido y guarda. Cada guardado crea una versión nueva; las anteriores no
          cambian.
        </p>

        <form onSubmit={onSubmit} noValidate>
          <label htmlFor="version-content" className={styles.srOnly}>
            Contenido de la versión
          </label>
          <textarea
            id="version-content"
            rows={12}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setNotice(null);
            }}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? "version-content-error" : undefined}
            disabled={isPending}
          />
          {fieldError && (
            <p id="version-content-error" className={styles.fieldError} role="alert">
              {fieldError}
            </p>
          )}

          {notice?.kind === "error" && (
            <p className={styles.errorBanner} role="alert">
              {notice.text}
            </p>
          )}
          {notice?.kind === "success" && (
            <p className={styles.successBanner} role="status">
              {notice.text}
            </p>
          )}

          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={isPending || !hasChanges}>
              {isPending ? "Guardando…" : "Guardar como nueva versión"}
            </button>
            <span className={styles.hint} aria-live="polite">
              {isPending
                ? ""
                : hasChanges
                  ? "Hay cambios sin guardar."
                  : "Sin cambios respecto a la versión activa."}
            </span>
          </div>
        </form>
      </section>

      <section className={styles.card} aria-labelledby="history-title">
        <div className={styles.cardHeader}>
          <h2 id="history-title">Historial de versiones</h2>
          <span className={styles.tagMuted}>
            {versions.length} {versions.length === 1 ? "versión" : "versiones"}
          </span>
        </div>
        {versions.length === 0 ? (
          <p className={styles.hint}>Este proyecto todavía no tiene versiones guardadas.</p>
        ) : (
          <ol className={styles.history}>
            {versions.map((version) => {
              const isActive = version.number === active?.number;
              return (
                <li key={version.number} className={isActive ? styles.historyActive : undefined}>
                  <details>
                    <summary>
                      <span className={styles.versionNumber}>v{version.number}</span>
                      {isActive && <span className={styles.tagActive}>activa</span>}
                      <span className={styles.tagMuted}>{version.source === "guided" ? "guiada" : "manual"}</span>
                      <time dateTime={version.createdAtIso} className={styles.hint}>
                        {version.createdAtLabel}
                      </time>
                    </summary>
                    <pre className={styles.readonlyText}>{version.content}</pre>
                  </details>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <AnalysisPanel
        projectId={projectId}
        activeVersionNumber={active?.number ?? null}
        hasUnsavedChanges={hasChanges}
        analysis={analysis}
      />
      <DraftPanel projectId={projectId} workspace={draftWorkspace} />
    </div>
  );
}
