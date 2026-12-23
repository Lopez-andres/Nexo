"use client";

import { useEffect, useRef } from "react";

import styles from "./studio.module.css";

export type StepState = "idle" | "pending" | "detected" | "done" | "omitted";

export interface Step<Id extends string> {
  readonly id: Id;
  readonly label: string;
  readonly state: StepState;
}

const STATE_LABELS: Record<StepState, string> = {
  idle: "sin analizar", pending: "falta", detected: "detectado en tu texto", done: "listo", omitted: "omitido",
};
const MARKS: Partial<Record<StepState, string>> = { done: "✓", omitted: "–" };

interface Props<Id extends string> {
  readonly label: string;
  readonly steps: readonly Step<Id>[];
  readonly active: Id | null;
  readonly disabled: boolean;
  readonly onSelect: (id: Id) => void;
}

/** Franja de pasos numerados y conectados (NEXO-UI-018 y 019), común a los dos módulos. */
export function StepTrack<Id extends string>({ label, steps, active, disabled, onSelect }: Props<Id>) {
  const activeRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // Si la franja no cabe, el paso activo siempre queda a la vista.
    const item = activeRef.current;
    const track = item?.parentElement;
    if (!item || !track) return;
    if (item.offsetLeft < track.scrollLeft) track.scrollLeft = item.offsetLeft;
    else if (item.offsetLeft + item.offsetWidth > track.scrollLeft + track.clientWidth) track.scrollLeft = item.offsetLeft + item.offsetWidth - track.clientWidth;
  }, [active]);

  return (
    <nav aria-label={label} className={styles.trackNav}>
      <ol className={styles.track}>
        {steps.map((step, index) => {
          const isActive = step.id === active;
          return (
            <li key={step.id} ref={isActive ? activeRef : undefined} className={styles.step} data-active={isActive || undefined} data-state={step.state}>
              <button
                type="button"
                className={styles.stepButton}
                aria-current={isActive ? "step" : undefined}
                aria-label={`Paso ${index + 1}: ${step.label}, ${STATE_LABELS[step.state]}`}
                onClick={() => onSelect(step.id)}
                disabled={disabled}
              >
                <span className={styles.stepNumber} aria-hidden="true">{MARKS[step.state] ?? index + 1}</span>
                <span className={styles.stepLabel}>{step.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
