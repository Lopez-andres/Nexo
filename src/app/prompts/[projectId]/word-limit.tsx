import { useState, type CSSProperties } from "react";

import { DEFAULT_WORD_LIMIT, MAX_WORD_LIMIT, MIN_WORD_LIMIT, WORD_LIMIT_STEP, wordLimitOf } from "@/domain/response-word-limit";

import styles from "../../_components/studio.module.css";
import type { PromptSession, PromptSessionState } from "../prompt-session";

/**
 * Límite de palabras de la respuesta (SPEC-PROMPT-007). Muestra lo que dice la
 * línea del prompt: activarlo, moverlo o apagarlo edita el texto, sin la IA.
 */
export function WordLimit({ session, state }: { readonly session: PromptSession; readonly state: PromptSessionState }) {
  const limit = wordLimitOf(state.text);
  const [lastUsed, setLastUsed] = useState(DEFAULT_WORD_LIMIT);
  const locked = !state.text.trim() || (state.operation !== null && state.operation.kind !== "analyze");
  const value = limit ?? lastUsed;
  const position = Math.min(1, Math.max(0, (value - MIN_WORD_LIMIT) / (MAX_WORD_LIMIT - MIN_WORD_LIMIT)));

  function toggle(active: boolean) {
    if (limit !== null) setLastUsed(limit);
    session.setWordLimit(active ? lastUsed : null);
  }

  return (
    <section className={`${styles.refine} ${styles.wordLimit}`} aria-label="Límite de la respuesta">
      <label className={styles.switch}>
        <input type="checkbox" role="switch" checked={limit !== null} onChange={(event) => toggle(event.target.checked)} aria-describedby="word-limit-hint" disabled={locked} />
        Límite de palabras
      </label>
      <input
        type="range"
        className={styles.range}
        style={{ "--fill": `${position * 100}%` } as CSSProperties}
        min={MIN_WORD_LIMIT}
        max={MAX_WORD_LIMIT}
        step={WORD_LIMIT_STEP}
        value={value}
        onChange={(event) => session.setWordLimit(Number(event.target.value))}
        aria-label="Máximo de palabras en la respuesta"
        aria-valuetext={`${value} palabras`}
        disabled={locked || limit === null}
      />
      <output className={styles.wordLimitValue}>{limit === null ? "Sin límite" : `${limit.toLocaleString("es")} palabras`}</output>
      <p id="word-limit-hint" className={styles.hint}>Se escribe al final del prompt. Los modelos lo cumplen de forma aproximada.</p>
    </section>
  );
}
