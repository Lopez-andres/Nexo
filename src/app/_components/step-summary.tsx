import type { ReactNode } from "react";

import { SlidersIcon } from "./icons";
import styles from "./studio.module.css";

export interface SummaryItem {
  readonly id: string;
  readonly label: string;
  /** Lo elegido; `null` si el paso se omitió. */
  readonly text: string | null;
}

interface Props {
  readonly items: readonly SummaryItem[];
  /** Último paso definido: se muestra primero. */
  readonly latest: string | null;
  readonly empty: string;
  readonly children?: ReactNode;
}

function Row({ item }: { readonly item: SummaryItem }) {
  return (
    <>
      <span className={styles.summaryMark} data-omitted={item.text === null || undefined} aria-hidden="true">{item.text === null ? "–" : "✓"}</span>
      <span className={styles.summaryText}><strong>{item.label}</strong>{item.text !== null && `: ${item.text}`}</span>
    </>
  );
}

/** «Resumen del paso» (NEXO-UI-022): lo último definido y, plegadas, las demás decisiones. */
export function StepSummary({ items, latest, empty, children }: Props) {
  // Con un aviso propio (qué cambió) las decisiones quedan todas plegadas.
  const last = children ? undefined : items.find((item) => item.id === latest) ?? items.at(-1);
  const others = items.filter((item) => item !== last);
  return (
    <section className={styles.summary} aria-labelledby="summary-title">
      <h3 id="summary-title"><SlidersIcon />Resumen del paso</h3>
      {children}
      {last
        ? <p className={styles.summaryCard} aria-live="polite"><Row item={last} /></p>
        : !children && <p className={styles.hint}>{empty}</p>}
      {others.length > 0 && (
        <details className={styles.summaryMore}>
          <summary>{last ? "Ver las demás decisiones" : "Ver las decisiones"} ({others.length})</summary>
          <ul className={styles.summaryList}>{others.map((item) => <li key={item.id}><Row item={item} /></li>)}</ul>
        </details>
      )}
    </section>
  );
}
