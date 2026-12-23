"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useAppStatus } from "../_components/app-shell";
import styles from "../_components/studio.module.css";
import { createProjectAction } from "./actions";
import { FIELD_MESSAGES, SAVE_FAILURE_MESSAGE } from "./handlers";
import { countWords, deriveProjectName } from "./project-name";

export interface RecentProjectView {
  readonly id: string;
  readonly name: string;
  readonly versionCount: number;
  readonly lastActivityIso: string;
  readonly lastActivityLabel: string;
}

/** Texto escrito en la entrada; vive mientras la pestaña esté abierta. */
const entryMemory = { baseText: "" };

const EXAMPLE = "Actúa como profesor de programación y explícale a un estudiante de primer semestre qué es una función recursiva, con un ejemplo en Python.";

/**
 * Entrada de Prompts (NEXO-UI-002 y 003): pegar el prompt y analizar en un
 * solo paso. El análisis empieza al abrir el estudio del proyecto creado.
 */
export function PromptStart({ recent }: { readonly recent: readonly RecentProjectView[] }) {
  const router = useRouter();
  const setStatus = useAppStatus();
  const [baseText, setBaseTextState] = useState(() => entryMemory.baseText);
  const [baseError, setBaseError] = useState<string | null>(null);
  // Lo escrito sobrevive al ir a Skills y volver (en memoria, nunca en el disco).
  const setBaseText = (value: string) => { entryMemory.baseText = value; setBaseTextState(value); };
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    if (!baseText.trim()) {
      setBaseError(FIELD_MESSAGES.baseText);
      return;
    }
    setBaseError(null);
    setBusy(true);
    setStatus({ kind: "busy", text: "Creando proyecto…" });
    try {
      const result = await createProjectAction({ name: deriveProjectName(baseText), baseText });
      if (result.ok) {
        entryMemory.baseText = "";
        router.push(`/prompts/${result.data.projectId}?analizar=1`);
        return;
      }
      setBusy(false);
      setStatus({ kind: "error", text: "No se pudo crear" });
      if (result.kind === "validation") {
        setBaseError(result.fieldErrors.baseText ?? result.fieldErrors.name ?? null);
      } else {
        setFailure(result.message);
      }
    } catch {
      setBusy(false);
      setStatus({ kind: "error", text: "No se pudo crear" });
      setFailure(SAVE_FAILURE_MESSAGE);
    }
  }

  const words = countWords(baseText);

  return (
    <main className={styles.hero}>
      <div>
        <h1>Creador de prompts</h1>
        <p className={styles.lede}>
          Pega un prompt base. Lo estructuro en siete secciones, te pregunto solo lo que falte y lo refino con
          técnicas de prompt engineering.
        </p>
      </div>

      <form className={styles.heroCard} onSubmit={(event) => void start(event)} noValidate aria-busy={busy}>
        <div className={styles.field}>
          <label className={styles.lab} htmlFor="base-text">Prompt base</label>
          <textarea
            id="base-text"
            className={`${styles.textarea} ${styles.base}`}
            placeholder="Pega aquí tu prompt. Puede ser una sola línea."
            value={baseText}
            onChange={(event) => setBaseText(event.target.value)}
            aria-invalid={baseError ? true : undefined}
            aria-describedby={baseError ? "base-text-error base-text-count" : "base-text-count"}
            disabled={busy}
          />
          <p id="base-text-count" className={styles.counter}>{words} {words === 1 ? "palabra" : "palabras"}</p>
          {baseError && <p id="base-text-error" className={styles.fieldError} role="alert">{baseError}</p>}
        </div>
        <div className={styles.actions}>
          <button type="submit" className={styles.btn} disabled={busy}>Analizar prompt</button>
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => setBaseText(EXAMPLE)} disabled={busy}>Cargar ejemplo</button>
        </div>
        <p className={styles.hint}>Al analizar, el texto se envía al proveedor de IA configurado en el servidor.</p>
        {failure && <p className={`${styles.banner} ${styles.bannerError}`} role="alert">{failure}</p>}
        {busy && (
          <div className={styles.loadScreen} role="status">
            <div className={styles.loadCard}>
              <span className={styles.orb} aria-hidden="true"><i /><i /><i /></span>
              <span className={styles.loadMsg}>Creando tu proyecto…</span>
              <span className={styles.hint}>Después analizo el prompt.</span>
            </div>
          </div>
        )}
      </form>

      {recent.length > 0 && (
        <section className={styles.recent} aria-labelledby="recent-title">
          <h2 id="recent-title">Recientes</h2>
          <ul className={styles.recentList}>
            {recent.map((project) => (
              <li key={project.id}>
                <Link className={styles.recentCard} href={`/prompts/${project.id}`}>
                  <strong>{project.name}</strong>
                  <span>
                    {project.versionCount} {project.versionCount === 1 ? "versión" : "versiones"} ·{" "}
                    <time dateTime={project.lastActivityIso}>{project.lastActivityLabel}</time>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
