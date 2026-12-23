"use client";

import { memo, type Ref } from "react";

import { splitDataMarkers } from "./data-markers";
import styles from "./studio.module.css";

const Line = memo(function Line({ text }: { readonly text: string }) {
  return (
    <div className={styles.codeLine}>
      {/* El espacio de ancho cero da altura a las líneas vacías. */}
      <span>{text ? splitDataMarkers(text).map((part, index) => (index % 2 === 1 ? <mark key={index}>{part}</mark> : part)) : "\u200b"}</span>
    </div>
  );
});

interface Props {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly readOnly?: boolean;
  readonly invalid?: boolean;
  readonly describedBy?: string;
  readonly onChange?: (value: string) => void;
  readonly areaRef?: Ref<HTMLTextAreaElement>;
}

/**
 * Texto con números de línea (NEXO-UI-020). Un `textarea` normal va encima de
 * una copia invisible de cada línea: la copia mide lo mismo, así que su número
 * queda alineado aunque la línea se parta, y resalta los `[DATO: …]`.
 */
export function CodeArea({ id, label, value, readOnly = false, invalid, describedBy, onChange, areaRef }: Props) {
  const lines = value.split(/\r\n|\r|\n/);
  return (
    <div className={styles.code} style={{ "--digits": Math.max(2, String(lines.length).length) } as React.CSSProperties}>
      <div className={styles.codeMirror} aria-hidden="true">
        {lines.map((line, index) => <Line key={index} text={line} />)}
      </div>
      <textarea
        id={id}
        ref={areaRef}
        className={styles.codeInput}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={value}
        readOnly={readOnly}
        onChange={(event) => onChange?.(event.target.value)}
        spellCheck={false}
      />
    </div>
  );
}
