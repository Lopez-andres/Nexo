import type { ReactNode } from "react";

import type { PromptSectionKey } from "@/domain/prompt-analysis";

import styles from "../../_components/studio.module.css";

/** Encabezados que produce el borrador (es y en) y la sección a la que llevan. */
const HEADING_KEYS: Readonly<Record<string, PromptSectionKey>> = {
  rol: "role", role: "role",
  tarea: "task", task: "task",
  audiencia: "audience", audience: "audience",
  contexto: "context", context: "context",
  tono: "tone", tone: "tone",
  formato: "format", format: "format",
  ejemplos: "examples", examples: "examples",
};

const DATA_MARKER = /(\[DATO:[^\]\r\n]*\])/gi;

function withMarkers(line: string, keyPrefix: string): ReactNode[] {
  return line.split(DATA_MARKER).map((part, index) =>
    index % 2 === 1
      ? <mark key={`${keyPrefix}-${index}`} className={styles.hole}>{part}</mark>
      : part,
  );
}

/**
 * Pinta un prompt como en la hoja del artefacto: los encabezados de sección
 * llevan a su sección y los marcadores `[DATO: …]` se resaltan. El texto se
 * conserva tal cual (lo que se copia o descarga es el texto guardado).
 */
export function PromptText({ text, onHeading }: { readonly text: string; readonly onHeading?: (key: PromptSectionKey) => void }) {
  let fence = false;
  return (
    <>
      {text.split("\n").map((line, index) => {
        const key = `l${index}`;
        if (/^\s*```/.test(line)) fence = !fence;
        const heading = fence ? null : /^#{1,3}\s+(.+?)\s*$/.exec(line);
        if (heading) {
          const sectionKey = HEADING_KEYS[heading[1]!.toLowerCase()];
          return sectionKey && onHeading
            ? <button key={key} type="button" className={styles.sh} onClick={() => onHeading(sectionKey)}>{heading[1]}</button>
            : <span key={key} className={`${styles.sh} ${styles.shPlain}`}>{heading[1]}</span>;
        }
        return <span key={key}>{withMarkers(line, key)}{"\n"}</span>;
      })}
    </>
  );
}
