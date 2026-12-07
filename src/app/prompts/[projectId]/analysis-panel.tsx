"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { analyzePromptAction } from "../analysis-actions";
import { ANALYSIS_MESSAGES } from "../analysis-handlers";
import styles from "../prompts.module.css";

export type SectionStatusView = "complete" | "missing" | "unclear";

export interface AnalysisSectionView {
  readonly key: string;
  readonly label: string;
  readonly status: SectionStatusView;
  readonly text: string | null;
  readonly question: string | null;
  readonly options: readonly string[];
}

export interface AnalysisView {
  readonly sourceVersionNumber: number | null;
  readonly providerLabel: string;
  readonly model: string;
  readonly language: string;
  readonly createdAtIso: string;
  readonly createdAtLabel: string;
  readonly sections: readonly AnalysisSectionView[];
}

interface Props {
  readonly projectId: string;
  readonly activeVersionNumber: number | null;
  readonly hasUnsavedChanges: boolean;
  readonly analysis: AnalysisView | null;
}

const STATUS_LABEL: Record<SectionStatusView, string> = {
  complete: "Completa",
  missing: "Falta",
  unclear: "Necesita aclaración",
};

/**
 * Panel «Análisis del prompt» (SPEC-AI-001). Analiza la versión activa
 * guardada mediante una acción de servidor y muestra el último análisis
 * persistido. No muestra razonamiento del modelo.
 */
export function AnalysisPanel({ projectId, activeVersionNumber, hasUnsavedChanges, analysis }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const pendingCount = analysis?.sections.filter((s) => s.status !== "complete").length ?? 0;
  const isOutdated =
    analysis !== null && activeVersionNumber !== null && analysis.sourceVersionNumber !== activeVersionNumber;

  function analyze() {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      try {
        const result = await analyzePromptAction({ projectId });
        if (result.ok) {
          setSuccess(`Análisis de v${activeVersionNumber} guardado.`);
          router.refresh();
        } else {
          setError(result.message);
        }
      } catch {
        setError(ANALYSIS_MESSAGES.failure);
      }
    });
  }

  return (
    <section className={styles.card} aria-labelledby="analysis-title" aria-busy={isPending}>
      <div className={styles.cardHeader}>
        <h2 id="analysis-title">Análisis del prompt</h2>
        {analysis && analysis.sourceVersionNumber !== null && (
          <span className={styles.tagMuted}>Sobre v{analysis.sourceVersionNumber}</span>
        )}
      </div>
      <p className={styles.hint}>
        Identifica qué secciones tiene tu prompt y qué falta preguntar. Usa un proveedor externo
        (Anthropic): el contenido de la versión activa se envía solo cuando pulsas «Analizar prompt».
        El análisis no modifica tu prompt.
      </p>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onClick={analyze}
          disabled={isPending || activeVersionNumber === null}
        >
          {isPending ? "Analizando…" : analysis ? "Analizar de nuevo" : "Analizar prompt"}
        </button>
        {activeVersionNumber !== null && (
          <span className={styles.hint}>
            {hasUnsavedChanges
              ? `Se analizará v${activeVersionNumber}, la versión guardada; tus cambios sin guardar no se envían.`
              : `Se analizará v${activeVersionNumber}.`}
          </span>
        )}
      </div>

      {isPending && (
        <p className={styles.loading} role="status">
          Analizando v{activeVersionNumber}. Puede tardar unos segundos…
        </p>
      )}
      {error && (
        <p className={styles.errorBanner} role="alert">
          {error}
        </p>
      )}
      {success && !isPending && (
        <p className={styles.successBanner} role="status">
          {success}
        </p>
      )}

      {analysis && (
        <div className={styles.analysis}>
          <p className={styles.analysisMeta}>
            {analysis.providerLabel} · {analysis.model} · idioma «{analysis.language}» ·{" "}
            <time dateTime={analysis.createdAtIso}>{analysis.createdAtLabel}</time>
          </p>
          {isOutdated && (
            <p className={styles.notice}>
              Este análisis corresponde a v{analysis.sourceVersionNumber}. La versión activa es v
              {activeVersionNumber}: vuelve a analizar para actualizarlo.
            </p>
          )}
          <p className={styles.analysisSummary}>
            {pendingCount === 0
              ? "Las siete secciones están completas."
              : `${pendingCount} de 7 secciones necesitan información. Las preguntas se responderán en el siguiente paso del creador.`}
          </p>

          <ol className={styles.sections}>
            {analysis.sections.map((section) => (
              <li key={section.key} className={styles[`section_${section.status}`]}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionLabel}>{section.label}</span>
                  <span className={styles[`status_${section.status}`]}>{STATUS_LABEL[section.status]}</span>
                </div>
                {section.text && <p className={styles.sectionText}>{section.text}</p>}
                {section.question && <p className={styles.sectionQuestion}>{section.question}</p>}
                {section.options.length > 0 && (
                  <ul className={styles.options} aria-label={`Opciones sugeridas para ${section.label}`}>
                    {section.options.map((option) => (
                      <li key={option}>{option}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
