"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { PROMPT_SECTION_KEYS } from "@/domain/prompt-analysis";

import { RefreshIcon } from "../../_components/icons";
import { playSound } from "../../_components/sounds";
import { StepTrack } from "../../_components/step-track";
import styles from "../../_components/studio.module.css";
import type { PromptSessionData, PromptSessionState } from "../prompt-session";
import { openPromptSession, takeReload } from "../prompt-sessions";
import { SECTION_LABELS, sectionState } from "../section-labels";
import { ResultSheet } from "./result-sheet";
import { SectionsPane } from "./sections-pane";

interface Props {
  readonly data: PromptSessionData;
  /** Viene de la entrada: analizar al abrir si todavía no hay análisis. */
  readonly autoAnalyze: boolean;
}

/** Margen para que llegue a la base un guardado que salió al recargar. */
const RELOAD_CHECK_MS = 800;

/**
 * Estudio de un prompt en una sola pantalla (SPEC-UI-002): franja de pasos,
 * preguntas a la izquierda y el texto vigente a la derecha. El estado vive en
 * la sesión del prompt, no aquí: sigue aunque se cambie de módulo.
 */
export function PromptStudio({ data, autoAnalyze }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [session] = useState(() => openPromptSession(data));
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const autoRan = useRef(false);

  useEffect(() => session.hydrate(data), [session, data]);
  useEffect(() => () => session.leave(), [session]);
  useMessageSounds(state);
  useEffect(() => { if (takeReload()) setTimeout(() => router.refresh(), RELOAD_CHECK_MS); }, [router]);

  // Desde la entrada: el análisis empieza sin otro clic (NEXO-UI-002).
  useEffect(() => {
    if (!autoAnalyze || autoRan.current) return;
    autoRan.current = true;
    router.replace(pathname, { scroll: false });
    if (!session.getState().analysis) void session.analyze();
  }, [autoAnalyze, pathname, router, session]);

  const { analysis, savedDecisions } = state;
  return (
    <main className={styles.studio}>
      <div className={styles.studioHead}>
        <h1>{state.title}</h1>
        <Link className={styles.restart} href="/prompts"><RefreshIcon />Empezar de nuevo</Link>
      </div>

      <StepTrack
        label="Secciones del prompt"
        steps={PROMPT_SECTION_KEYS.map((key, index) => ({
          id: key, label: SECTION_LABELS[key], state: sectionState(analysis?.sections[index], savedDecisions[index]),
        }))}
        active={analysis ? state.activeKey : null}
        disabled={!analysis || state.stepping || state.operation?.kind === "analyze"}
        onSelect={(key) => session.goTo(key)}
      />

      <div className={styles.work}>
        <section className={styles.panel} aria-label="Secciones" aria-busy={state.operation?.kind === "analyze"}>
          <SectionsPane session={session} state={state} />
        </section>
        <ResultSheet session={session} state={state} />
      </div>
    </main>
  );
}

/** Los avisos que no vienen de la IA también suenan (los de la IA los anuncia la barra). */
function useMessageSounds({ saveState, panelMessage, sheetMessage }: PromptSessionState): void {
  const saveFailed = saveState === "error";
  const saveWarns = saveState === "empty" || saveState === "conflict";
  const hasError = panelMessage?.kind === "error" || sheetMessage?.kind === "error" || saveFailed;
  const hasWarning = panelMessage?.kind === "warn" || sheetMessage?.kind === "warn" || saveWarns;
  useEffect(() => { if (hasError) playSound("error"); }, [hasError]);
  useEffect(() => { if (hasWarning) playSound("warn"); }, [hasWarning]);
}
