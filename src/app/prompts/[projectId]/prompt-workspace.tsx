"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import { saveVersionAction } from "../actions";
import { AnalysisPanel, type AnalysisView } from "./analysis-panel";
import { DraftPanel, type DraftPanelView } from "./draft-panel";
import { ImprovementPanel } from "./improvement-panel";
import { SAVE_FAILURE_MESSAGE, validateVersionContent } from "../handlers";
import { createMarkdownDownload, findDataMarkers } from "../export";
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
  readonly projectName: string;
  readonly baseText: string;
  /** Historial en orden ascendente; la última es la versión activa. */
  readonly versions: readonly VersionView[];
  /** Último análisis persistido, si existe. */
  readonly analysis: AnalysisView | null;
  readonly draftWorkspace: DraftPanelView | null;
}

type Notice = { readonly kind: "success" | "error"; readonly text: string } | null;

export function PromptWorkspaceView({ projectId, projectName, baseText, versions, analysis, draftWorkspace }: Props) {
  const router = useRouter();
  const active = versions.at(-1) ?? null;
  const activeContent = active?.content ?? baseText;

  // El borrador vive en el cliente: un fallo de guardado nunca lo borra.
  const [draft, setDraft] = useState(activeContent);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [exportNotice, setExportNotice] = useState<Notice>(null);
  const [isPending, startTransition] = useTransition();
  const [pendingExport, setPendingExport] = useState<"copy" | "download" | null>(null);
  const [isCopying, setIsCopying] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const editAfterDialogRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (pendingExport && dialog && !dialog.open) dialog.showModal();
    if (!pendingExport && dialog?.open) dialog.close();

    if (!pendingExport && editAfterDialogRef.current) {
      editAfterDialogRef.current = false;
      textareaRef.current?.focus();
    }
  }, [pendingExport]);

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

  async function performExport(action: "copy" | "download") {
    setPendingExport(null);
    setExportNotice(null);

    if (action === "copy") {
      setIsCopying(true);
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
        await navigator.clipboard.writeText(activeContent);
        setExportNotice({ kind: "success", text: `Versión activa v${active?.number} copiada.` });
      } catch {
        setExportNotice({ kind: "error", text: `No se pudo copiar. Abre v${active?.number} en el historial para seleccionar y copiar manualmente la versión guardada.` });
      } finally {
        setIsCopying(false);
      }
      return;
    }

    try {
      const download = createMarkdownDownload(activeContent, projectName, active?.number ?? 1);
      const url = URL.createObjectURL(download.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = download.filename;
      link.hidden = true;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportNotice({ kind: "success", text: `Descarga de la versión activa v${active?.number} iniciada.` });
    } catch {
      setExportNotice({ kind: "error", text: "No se pudo iniciar la descarga. Inténtalo de nuevo." });
    }
  }

  function requestExport(action: "copy" | "download") {
    setExportNotice(null);
    if (findDataMarkers(activeContent).length > 0) {
      setPendingExport(action);
      return;
    }
    void performExport(action);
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
            ref={textareaRef}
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

        {active && (
          <div className={styles.exportActions} aria-label="Copiar o descargar la versión activa">
            <p className={styles.hint}>
              Estas acciones usan v{active.number}, la última versión guardada; los cambios sin guardar no se incluyen.
            </p>
            <div className={styles.actions}>
              <button type="button" className={styles.secondary} onClick={() => requestExport("copy")} disabled={isCopying}>
                {isCopying ? "Copiando…" : "Copiar versión activa"}
              </button>
              <button type="button" className={styles.secondary} onClick={() => requestExport("download")}>
                Descargar .md
              </button>
            </div>
            {exportNotice && (
              <p className={exportNotice.kind === "error" ? styles.errorBanner : styles.successBanner} role={exportNotice.kind === "error" ? "alert" : "status"}>
                {exportNotice.text}
              </p>
            )}
          </div>
        )}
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
      <ImprovementPanel projectId={projectId} activeVersionNumber={active?.number ?? 0} hasUnsavedChanges={hasChanges} />

      <dialog
        ref={dialogRef}
        className={styles.exportDialog}
        aria-labelledby="export-warning-title"
        aria-describedby="export-warning-description"
        onCancel={(event) => {
          event.preventDefault();
          setPendingExport(null);
        }}
        onClose={() => setPendingExport(null)}
      >
        <h2 id="export-warning-title">Quedan datos por completar</h2>
        <p id="export-warning-description">
          La versión activa contiene {findDataMarkers(activeContent).length} marcador(es) [DATO: …]. Puedes completar el texto y guardarlo como una versión nueva, o continuar con la salida incompleta.
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => {
              editAfterDialogRef.current = true;
              setPendingExport(null);
              setExportNotice({ kind: "success", text: "Edita el texto y guárdalo como una versión nueva antes de copiarlo o descargarlo." });
            }}
          >
            Ir a completar
          </button>
          <button type="button" className={styles.primary} onClick={() => void performExport(pendingExport ?? "copy")}>
            {pendingExport === "download" ? "Descargar incompleta" : "Copiar incompleta"}
          </button>
          <button type="button" className={styles.secondary} onClick={() => setPendingExport(null)}>
            Cancelar
          </button>
        </div>
      </dialog>
    </div>
  );
}
