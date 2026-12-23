"use client";

import { useEffect, useState } from "react";

import { LOADING_TEXT, loadingPhrase, waitMessage, type LoadingKind } from "./loading-text";
import styles from "./studio.module.css";

interface Props {
  readonly kind: LoadingKind;
  /** Momento en que empezó la llamada: el contador sigue bien al volver de otro módulo. */
  readonly startedAt: number;
  /** Líneas de relleno donde aparecerá el resultado. */
  readonly skeleton?: boolean;
}

/** Carga en el lugar del resultado (NEXO-UI-024): animación, frase y segundos. */
export function LoadingPanel({ kind, startedAt, skeleton = false }: Props) {
  const [seconds, setSeconds] = useState(() => elapsed(startedAt));
  useEffect(() => {
    setSeconds(elapsed(startedAt));
    const timer = window.setInterval(() => setSeconds(elapsed(startedAt)), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  const wait = waitMessage(seconds);
  const phrase = loadingPhrase(kind, seconds);
  return (
    <div className={styles.loading}>
      <div className={styles.loadCard} data-loading={kind}>
        <span className={styles.orb} aria-hidden="true"><i /><i /><i /></span>
        {/* La frase rota y el contador corre: solo se anuncia lo que cambia el sentido de la espera. */}
        <span className={styles.loadText} aria-hidden="true">
          <strong key={phrase}>{phrase}…</strong>
          <span>{wait}</span>
        </span>
        <span className={styles.loadSeconds} aria-hidden="true">{seconds} s</span>
        <span className={styles.srOnly} role="status">{LOADING_TEXT[kind].status} {wait}</span>
      </div>
      {skeleton && <div className={styles.skel} aria-hidden="true"><i /><i /><i /><i /><i /></div>}
    </div>
  );
}

const elapsed = (startedAt: number) => Math.max(0, Math.floor((Date.now() - startedAt) / 1000));

/** Indicador del botón que inició la acción. */
export function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}
