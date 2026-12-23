"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { MAX_SAVED_PROMPTS } from "@/domain/prompt-project";

import { DocumentIcon } from "../_components/icons";
import { Spinner } from "../_components/loading-panel";
import { playSound } from "../_components/sounds";
import styles from "../_components/studio.module.css";
import { createProjectAction } from "./actions";
import { EMPTY_PROMPT_MESSAGE, SAVE_FAILURE_MESSAGE } from "./handlers";
import type { HistoryGroup } from "./history-groups";
import { markHistoryChanged, takeHistoryChange } from "./prompt-sessions";

/** Texto escrito en la entrada; vive mientras la pestaña esté abierta. */
const entryMemory = { baseText: "" };

const EXAMPLE = "Actúa como profesor de programación y explícale a un estudiante de primer semestre qué es una función recursiva, con un ejemplo en Python.";

const countWords = (text: string) => text.trim() ? text.trim().split(/\s+/).length : 0;

/**
 * Entrada de Prompts (NEXO-UI-002 y 017): pegar el prompt y analizar en un
 * solo paso, con el historial por fecha debajo.
 */
export function PromptStart({ history }: { readonly history: readonly HistoryGroup[] }) {
  const router = useRouter();
  const [baseText, setBaseTextState] = useState(() => entryMemory.baseText);
  const [error, setError] = useState<{ readonly field: boolean; readonly text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Lo escrito sobrevive al ir a Skills y volver (en memoria, nunca en el disco).
  const setBaseText = (value: string) => { entryMemory.baseText = value; setBaseTextState(value); };

  // Con «atrás», el navegador restaura la lista que tenía: se pide la actual si cambió.
  useEffect(() => { if (takeHistoryChange()) router.refresh(); }, [router]);

  function fail(text: string, field: boolean) {
    playSound("error");
    setBusy(false);
    setError({ text, field });
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!baseText.trim()) return fail(EMPTY_PROMPT_MESSAGE, true);
    setError(null);
    setBusy(true);
    try {
      const result = await createProjectAction({ baseText });
      if (!result.ok) return fail(result.message, result.kind === "validation");
      entryMemory.baseText = "";
      markHistoryChanged();
      router.push(`/prompts/${result.data.projectId}?analizar=1`);
    } catch {
      fail(SAVE_FAILURE_MESSAGE, false);
    }
  }

  const words = countWords(baseText);
  return (
    <main className={styles.hero}>
      <div>
        <h1>Creador de prompts</h1>
        <p className={styles.lede}>
          Pega un prompt base. Lo ordeno en siete secciones, te pregunto solo lo que falte y lo escribo con
          técnicas de prompt engineering.
        </p>
      </div>

      <form className={styles.heroCard} onSubmit={(event) => void start(event)} noValidate aria-busy={busy}>
        <label className={styles.lab} htmlFor="base-text">Prompt base</label>
        <textarea
          id="base-text"
          className={`${styles.textarea} ${styles.base}`}
          placeholder="Pega aquí tu prompt. Puede ser una sola línea."
          value={baseText}
          onChange={(event) => setBaseText(event.target.value)}
          aria-invalid={error?.field || undefined}
          aria-describedby={error?.field ? "base-text-error base-text-count" : "base-text-count"}
          disabled={busy}
        />
        <p id="base-text-count" className={styles.counter}>{words} {words === 1 ? "palabra" : "palabras"}</p>
        {error?.field && <p id="base-text-error" className={styles.fieldError} role="alert">{error.text}</p>}
        <div className={styles.actions}>
          <button type="submit" className={styles.btn} disabled={busy}>{!busy ? "Analizar prompt" : <><Spinner />Abriendo…</>}</button>
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => setBaseText(EXAMPLE)} disabled={busy}>Cargar ejemplo</button>
        </div>
        <p className={styles.hint}>Al analizar, el texto se envía al proveedor de IA configurado en el servidor.</p>
        {error && !error.field && <p className={`${styles.banner} ${styles.bannerError}`} role="alert">{error.text}</p>}
      </form>

      {history.length > 0 && (
        <section className={styles.history} aria-labelledby="history-title">
          <h2 id="history-title">Historial</h2>
          <p className={styles.hint}>Se guardan tus últimos {MAX_SAVED_PROMPTS} prompts. Al crear otro, se borra el más antiguo.</p>
          {history.map((group) => (
            <section key={group.label} className={styles.historyGroup} aria-label={group.label}>
              <h3>{group.label}</h3>
              <ul className={styles.historyList}>
                {group.items.map((item) => (
                  <li key={item.id}>
                    <Link className={styles.historyCard} href={`/prompts/${item.id}`}>
                      <span className={styles.historyIcon}><DocumentIcon /></span>
                      <span>{item.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      )}
    </main>
  );
}
