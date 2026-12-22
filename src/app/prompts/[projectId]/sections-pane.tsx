"use client";

import type { PromptSectionKey } from "@/domain/prompt-analysis";
import { MAX_RESPONSE_WORDS, MAX_SECTION_TEXT_LENGTH, MIN_RESPONSE_WORDS, type SectionDecision } from "@/domain/prompt-draft";

import styles from "../../_components/studio.module.css";
import { Banner, PaneLoad, type Busy, type Msg } from "./studio-parts";

export interface SectionView {
  readonly key: PromptSectionKey;
  readonly label: string;
  readonly status: "complete" | "missing" | "unclear";
  readonly text: string | null;
  readonly question: string | null;
  readonly options: readonly string[];
}

export interface AnalysisView {
  readonly sourceVersionNumber: number | null;
  readonly providerLabel: string;
  readonly model: string;
  readonly createdAtIso: string;
  readonly createdAtLabel: string;
  readonly sections: readonly SectionView[];
}

export const STATUS_LABELS = { complete: "Completa", missing: "Falta", unclear: "Necesita aclaración" } as const;
export const DECISION_LABELS = { pending: "Pendiente", confirmed: "Confirmada", answered: "Respondida", omitted: "Omitida" } as const;

export interface LengthSettingsView { readonly maxWords: string; readonly exclude: boolean }

interface Props {
  readonly analysis: AnalysisView | null;
  readonly stale: boolean;
  readonly activeVersionNumber: number;
  readonly decisions: readonly SectionDecision[];
  readonly collecting: boolean;
  readonly collectOrder: readonly PromptSectionKey[];
  readonly activeKey: PromptSectionKey;
  readonly busy: Busy | null;
  readonly message: Msg | null;
  readonly settings: LengthSettingsView;
  readonly settingsDirty: boolean;
  readonly onSettings: (settings: LengthSettingsView) => void;
  readonly onSaveSettings: () => void;
  readonly onAnalyze: () => void;
  readonly onEdit: (key: PromptSectionKey, update: Partial<SectionDecision>) => void;
  readonly onBack: () => void;
  readonly onStep: (action: "next" | "skip") => void;
  readonly onApply: (state: "confirmed" | "answered" | "omitted") => void;
  readonly onResume: () => void;
}

function Options({ section, decision, disabled, onEdit }: { section: SectionView; decision: SectionDecision; disabled: boolean; onEdit: Props["onEdit"] }) {
  const isComplete = section.status === "complete";
  return (
    <>
      {section.options.length > 0 && (
        <fieldset className={styles.opts} disabled={disabled}>
          <legend className={styles.srOnly}>Opciones sugeridas para {section.label}</legend>
          {section.options.map((option) => (
            <label key={option} className={styles.opt}>
              <input
                type="checkbox"
                checked={decision.selectedOptions.includes(option)}
                onChange={(event) => onEdit(section.key, {
                  selectedOptions: event.target.checked
                    ? section.options.filter((item) => item === option || decision.selectedOptions.includes(item))
                    : decision.selectedOptions.filter((item) => item !== option),
                })}
              />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className={styles.custom}>
        <label className={styles.lab} htmlFor={`custom-${section.key}`}>
          {isComplete ? "Editar el texto (opcional)" : "Tu respuesta (opcional)"}
        </label>
        <textarea
          id={`custom-${section.key}`}
          className={styles.textarea}
          maxLength={MAX_SECTION_TEXT_LENGTH}
          value={(isComplete ? decision.editedText : decision.customText) ?? ""}
          onChange={(event) => onEdit(section.key, isComplete ? { editedText: event.target.value } : { customText: event.target.value })}
          placeholder={isComplete ? "Déjalo vacío para usar el texto detectado" : "Escribe la tuya si ninguna opción encaja"}
          disabled={disabled}
        />
      </div>
    </>
  );
}

/**
 * Pestaña «Secciones» (NEXO-UI-005 y 006): pregunta solo lo que falta, una
 * sección a la vez, y permite revisar cualquier sección desde la franja.
 */
export function SectionsPane(props: Props) {
  const { analysis, stale, activeVersionNumber, decisions, collecting, collectOrder, activeKey, busy, message } = props;
  const disabled = busy !== null;

  if (!analysis) {
    return (
      <>
        <div className={styles.paneScroll}>
          {busy === "analyze" ? <PaneLoad text={`Analizando v${activeVersionNumber}…`} sub="Identifico las siete secciones y qué falta preguntarte." /> : null}
          <h2>Analiza tu prompt</h2>
          <p className={styles.q}>Identifico rol, tarea, audiencia, contexto, tono, formato y ejemplos, y te pregunto solo lo que falte.</p>
          <p className={styles.hint}>El texto de v{activeVersionNumber} se envía al proveedor de IA solo cuando pulsas «Analizar prompt». El análisis no cambia tu prompt.</p>
          <Banner message={message} />
        </div>
        <div className={styles.stepnav}>
          <span className={styles.grow} />
          <button type="button" className={styles.btn} onClick={props.onAnalyze} disabled={disabled || activeVersionNumber === 0}>
            {busy === "analyze" ? "Analizando…" : "Analizar prompt"}
          </button>
        </div>
      </>
    );
  }

  const index = analysis.sections.findIndex((section) => section.key === activeKey);
  const section = analysis.sections[index]!;
  const decision = decisions[index]!;
  const pendingCount = decisions.filter((item) => item.state === "pending").length;
  const pendingToAsk = analysis.sections.filter((item, position) => item.status !== "complete" && decisions[position]?.state === "pending").length;

  if (stale) {
    return (
      <>
        <div className={styles.paneScroll}>
          {busy === "analyze" ? <PaneLoad text={`Analizando v${activeVersionNumber}…`} /> : null}
          <h2>Tu prompt está en la hoja</h2>
          <p className={styles.q}>La versión activa es v{activeVersionNumber}. Cópiala o descárgala desde la hoja de la derecha.</p>
          <p className={styles.hint}>
            ¿Quieres afinarla? Usa «Ajuste libre» en la hoja, o vuelve a analizar v{activeVersionNumber} para revisar sus secciones una por una.
          </p>
          <Banner message={message} />
        </div>
        <div className={styles.stepnav}>
          <span className={styles.grow} />
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={props.onAnalyze} disabled={disabled}>Analizar v{activeVersionNumber} de nuevo</button>
        </div>
      </>
    );
  }

  if (collecting && collectOrder.includes(activeKey)) {
    const position = collectOrder.indexOf(activeKey);
    const ready = collectOrder.filter((key) => decisions.find((item) => item.sectionKey === key)?.state !== "pending").length;
    const last = position === collectOrder.length - 1;
    return (
      <>
        <div className={styles.paneScroll}>
          {busy === "preview" || busy === "rewrite" || busy === "confirm" ? <PaneLoad text="Escribiendo tu prompt…" /> : null}
          <p className={styles.statusLine}>Sección {position + 1} de {collectOrder.length} por definir · {ready} {ready === 1 ? "lista" : "listas"}</p>
          <h2 id="step-title" tabIndex={-1}>{section.label}</h2>
          <p className={styles.q}>{section.question ?? `Define ${section.label.toLowerCase()}.`}</p>
          <p className={styles.hint}>Elige una o varias opciones, o escribe la tuya. No se genera nada todavía.</p>
          <Options section={section} decision={decision} disabled={disabled} onEdit={props.onEdit} />
          <p className={styles.hint}>Al terminar, la IA escribe un prompt completo con todo lo que elegiste y lo deja en la hoja, listo para copiar.</p>
          <Banner message={message} />
        </div>
        <div className={styles.stepnav}>
          {position > 0 && <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={props.onBack} disabled={disabled}>Atrás</button>}
          <span className={styles.grow} />
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => props.onStep("skip")} disabled={disabled}>Omitir</button>
          <button type="button" className={styles.btn} onClick={() => props.onStep("next")} disabled={disabled}>
            {last ? "Terminar" : "Siguiente"}
          </button>
        </div>
      </>
    );
  }

  const isComplete = section.status === "complete";
  return (
    <>
      <div className={styles.paneScroll}>
        {busy === "preview" || busy === "rewrite" || busy === "confirm" ? <PaneLoad text="Escribiendo tu prompt…" /> : null}
        <p className={styles.statusLine}>
          {pendingCount === 0 ? "Las 7 secciones están resueltas. Ajusta lo que quieras." : `Quedan ${pendingCount} ${pendingCount === 1 ? "sección" : "secciones"} por definir.`}
        </p>
        {(
          <div className={styles.actions}>
            <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={props.onResume} disabled={disabled}>
              {pendingToAsk > 0 ? "Definir las que faltan" : "Escribir el prompt"}
            </button>
          </div>
        )}
        <h2 id="step-title" tabIndex={-1}>{section.label}</h2>
        <p className={styles.hint}>{STATUS_LABELS[section.status]} en tu prompt · {DECISION_LABELS[decision.state]}</p>
        {isComplete
          ? <p className={styles.sourceText}>{section.text}</p>
          : <p className={styles.q}>{section.question}</p>}
        {decision.state === "omitted" && <p className={styles.hint}>Omitida: no se incluye en el borrador.</p>}
        <Options section={section} decision={decision} disabled={disabled} onEdit={props.onEdit} />

        <details className={styles.details}>
          <summary>Extensión de la respuesta</summary>
          <div>
            <label className={styles.lab} htmlFor="max-words">Máximo de palabras (opcional)</label>
            <input
              id="max-words"
              className={styles.input}
              type="number"
              min={MIN_RESPONSE_WORDS}
              max={MAX_RESPONSE_WORDS}
              value={props.settings.maxWords}
              onChange={(event) => props.onSettings({ ...props.settings, maxWords: event.target.value })}
              disabled={disabled}
            />
            <label className={styles.opt}>
              <input type="checkbox" checked={props.settings.exclude} onChange={(event) => props.onSettings({ ...props.settings, exclude: event.target.checked })} disabled={disabled} />
              <span>Excluir código, JSON y tablas del conteo</span>
            </label>
            <p className={styles.hint}>Entre {MIN_RESPONSE_WORDS} y {MAX_RESPONSE_WORDS.toLocaleString("es")}. Los modelos cumplen los límites de forma aproximada.</p>
            <div className={styles.actions}>
              <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={props.onSaveSettings} disabled={disabled || !props.settingsDirty}>Guardar extensión</button>
            </div>
          </div>
        </details>
        <Banner message={message} />
      </div>
      <div className={styles.stepnav}>
        <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => props.onApply("omitted")} disabled={disabled || decision.state === "omitted"}>Omitir sección</button>
        <span className={styles.grow} />
        {isComplete
          ? <button type="button" className={styles.btn} onClick={() => props.onApply(decision.editedText?.trim() ? "answered" : "confirmed")} disabled={disabled}>Confirmar sección</button>
          : <button type="button" className={styles.btn} onClick={() => props.onApply("answered")} disabled={disabled}>Aplicar</button>}
      </div>
    </>
  );
}
