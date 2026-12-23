"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { CodeArea } from "./code-area";
import { findDataMarkers } from "./data-markers";
import { CloseIcon, CopyIcon, DownloadIcon, ExpandIcon, SparkleIcon } from "./icons";
import { playSound } from "./sounds";
import styles from "./studio.module.css";

interface Props {
  readonly title: string;
  /** Nombre del campo de texto para lectores de pantalla. */
  readonly textLabel: string;
  readonly value: string;
  readonly readOnly: boolean;
  readonly onChange?: (value: string) => void;
  readonly invalid?: boolean;
  readonly describedBy?: string;
  readonly createDownload: () => { readonly filename: string; readonly blob: Blob };
  /** Estado junto al título, por ejemplo «Guardado». */
  readonly status?: ReactNode;
  /** Pantalla de carga sobre el texto mientras la IA lo escribe. */
  readonly loading?: ReactNode;
  /** Adónde ir para completar los `[DATO: …]`; por defecto, al texto. */
  readonly onComplete?: () => void;
  readonly children?: ReactNode;
  /** Queda fijo al final de la hoja, siempre a la vista. */
  readonly footer?: ReactNode;
}

type ExportAction = "copy" | "download";
type Feedback = { readonly kind: "ok" | "error"; readonly text: string };

const COPIED_MS = 2000;

/**
 * Hoja del resultado (NEXO-UI-020 y 021), común a Prompts y Skills: texto con
 * números de línea, copiar, descargar y pantalla completa. Copia y descarga
 * exactamente lo que se ve.
 */
export function TextSheet(props: Props) {
  const { title, value, readOnly } = props;
  const [full, setFull] = useState(false);
  const [asking, setAsking] = useState<ExportAction | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fullAreaRef = useRef<HTMLTextAreaElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const fullRef = useRef<HTMLDialogElement>(null);
  const askRef = useRef<HTMLDialogElement>(null);

  useEffect(() => syncDialog(fullRef.current, full), [full]);
  useEffect(() => syncDialog(askRef.current, asking !== null), [asking]);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);
  // El aviso habla del texto que se copió: al cambiar ya no aplica.
  useEffect(() => setFeedback(null), [value]);

  function closeFull() {
    setFull(false);
    expandRef.current?.focus();
  }

  function requestExport(action: ExportAction) {
    if (findDataMarkers(value).length === 0) return void performExport(action);
    playSound("warn");
    setAsking(action);
  }

  async function performExport(action: ExportAction) {
    setAsking(null);
    try {
      if (action === "copy") {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setFeedback({ kind: "ok", text: "Copiado." });
        playSound("coin");
      } else {
        const { filename, blob } = props.createDownload();
        saveFile(filename, blob);
        setFeedback({ kind: "ok", text: `Descarga iniciada: ${filename}` });
        playSound("powerup");
      }
    } catch {
      playSound("error");
      setFeedback({
        kind: "error",
        text: action === "copy"
          ? "No se pudo copiar. El texto quedó seleccionado: cópialo con el teclado."
          : "No se pudo iniciar la descarga. Inténtalo de nuevo.",
      });
      if (action === "copy") (full ? fullAreaRef : areaRef).current?.select();
    }
  }

  function goComplete() {
    setAsking(null);
    if (props.onComplete) {
      setFull(false);
      props.onComplete();
      return;
    }
    const area = (full ? fullAreaRef : areaRef).current;
    const marker = findDataMarkers(value)[0];
    // Después de que el diálogo se cierre y devuelva el foco.
    window.setTimeout(() => {
      if (!area || !marker) return;
      const start = area.value.indexOf(marker);
      area.focus();
      area.setSelectionRange(start, start + marker.length);
    }, 0);
  }

  const copyButton = (
    <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => requestExport("copy")} disabled={!value.trim()}>
      <CopyIcon />{copied ? "Copiado" : "Copiar"}
    </button>
  );
  const markers = findDataMarkers(value).length;

  return (
    <section className={styles.sheet} aria-labelledby="sheet-title">
      <div className={styles.sheetHead}>
        <span className={styles.sheetIcon}><SparkleIcon /></span>
        <h2 id="sheet-title">{title}</h2>
        {props.status}
        <div className={styles.sheetCtrl}>
          {copyButton}
          <button type="button" className={styles.iconBtn} onClick={() => requestExport("download")} disabled={!value.trim()} aria-label="Descargar .md" title="Descargar .md"><DownloadIcon /></button>
          <button type="button" ref={expandRef} className={styles.iconBtn} onClick={() => setFull(true)} aria-label="Ver a pantalla completa" title="Pantalla completa"><ExpandIcon /></button>
        </div>
      </div>

      {props.loading}
      <div className={styles.codeScroll}>
        <CodeArea id="sheet-text" areaRef={areaRef} label={props.textLabel} value={value} readOnly={readOnly} invalid={props.invalid} describedBy={props.describedBy} onChange={props.onChange} />
      </div>
      <div className={styles.sheetFoot}>
        {feedback && <p className={`${styles.banner} ${feedback.kind === "error" ? styles.bannerError : styles.bannerOk}`} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.text}</p>}
        {props.children}
      </div>
      {props.footer}

      <dialog
        ref={fullRef}
        className={styles.fullscreen}
        aria-labelledby="full-title"
        onCancel={(event) => { if (event.target === event.currentTarget) { event.preventDefault(); closeFull(); } }}
        onClose={(event) => { if (event.target === event.currentTarget && full) closeFull(); }}
      >
        {full && (
          <>
            <div className={styles.sheetHead}>
              <span className={styles.sheetIcon}><SparkleIcon /></span>
              <h2 id="full-title">{title}</h2>
              {props.status}
              <div className={styles.sheetCtrl}>
                {copyButton}
                <button type="button" className={styles.iconBtn} onClick={closeFull} aria-label="Cerrar pantalla completa" title="Cerrar (Esc)"><CloseIcon /></button>
              </div>
            </div>
            {props.loading}
            <div className={styles.codeScroll}>
              <CodeArea id="sheet-text-full" areaRef={fullAreaRef} label={`${props.textLabel}, pantalla completa`} value={value} readOnly={readOnly} onChange={props.onChange} />
            </div>
          </>
        )}
      </dialog>

      <dialog
        ref={askRef}
        className={styles.dialog}
        aria-labelledby="export-warning-title"
        aria-describedby="export-warning-description"
        onClose={() => setAsking(null)}
      >
        <h2 id="export-warning-title">Quedan datos por completar</h2>
        <p id="export-warning-description">
          El texto tiene {markers === 1 ? "1 dato pendiente marcado" : `${markers} datos pendientes marcados`} como [DATO: …]. Puedes completarlo antes o seguir así.
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.btn} onClick={goComplete}>Ir a completar</button>
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => void performExport(asking ?? "copy")}>
            {asking === "download" ? "Descargar así" : "Copiar así"}
          </button>
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => setAsking(null)}>Cancelar</button>
        </div>
      </dialog>
    </section>
  );
}

function syncDialog(dialog: HTMLDialogElement | null, open: boolean): void {
  if (!dialog) return;
  if (open && !dialog.open) dialog.showModal();
  if (!open && dialog.open) dialog.close();
}

function saveFile(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
