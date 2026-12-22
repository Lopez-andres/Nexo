"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import styles from "./app-shell.module.css";

/**
 * Barra superior y estado global (SPEC-UI-001, NEXO-UI-001): marca, módulos
 * `Prompts · Skills`, qué está pasando y tema claro/oscuro.
 */

export type AppStatusKind = "idle" | "busy" | "error";
export interface AppStatus { readonly kind: AppStatusKind; readonly text?: string }

const StatusContext = createContext<(status: AppStatus) => void>(() => {});

/** Permite a cada pantalla decir en la barra qué está pasando. */
export function useAppStatus(): (status: AppStatus) => void {
  return useContext(StatusContext);
}

const MODES = [
  { href: "/prompts", label: "Prompts", mode: "prompts" },
  { href: "/skills", label: "Skills", mode: "skills" },
] as const;

const THEME_KEY = "nexo-theme";

function currentTheme(): "light" | "dark" {
  const stored = document.documentElement.dataset.theme;
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function AppShell({ children }: { readonly children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const mode = pathname.startsWith("/skills") ? "skills" : "prompts";
  const [status, setStatusState] = useState<AppStatus>({ kind: "idle" });
  const [dark, setDark] = useState<boolean | null>(null);
  // Última pantalla abierta de cada módulo: volver a Prompts o a Skills retoma lo que tenías.
  const [lastPath, setLastPath] = useState<Record<"prompts" | "skills", string>>({ prompts: "/prompts", skills: "/skills" });
  useEffect(() => {
    setLastPath((current) => (current[mode] === pathname ? current : { ...current, [mode]: pathname }));
  }, [mode, pathname]);

  useEffect(() => { setDark(currentTheme() === "dark"); }, []);
  // Cambiar de pantalla devuelve la barra a «Listo».
  useEffect(() => { setStatusState({ kind: "idle" }); }, [pathname]);

  const setStatus = useCallback((next: AppStatus) => setStatusState(next), []);
  const statusText = status.text ?? (status.kind === "busy" ? "Trabajando…" : status.kind === "error" ? "Error" : "Listo");

  function toggleTheme() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { window.localStorage.setItem(THEME_KEY, next); } catch { /* sin almacenamiento: dura hasta recargar */ }
    setDark(next === "dark");
  }

  const value = useMemo(() => setStatus, [setStatus]);

  return (
    <StatusContext.Provider value={value}>
      <div className={styles.app} data-mode={mode}>
        <header className={styles.topbar}>
          <div className={styles.barInner}>
            <Link href="/prompts" className={styles.brand}>
              <span className={styles.logo} aria-hidden="true" />
              Nexo
            </Link>
            <nav className={styles.modes} aria-label="Módulos">
              {MODES.map((item) => (
                <Link
                  key={item.mode}
                  href={lastPath[item.mode]}
                  className={styles.mode}
                  aria-current={mode === item.mode ? "page" : undefined}
                >
                  <span className={`${styles.dot} ${item.mode === "skills" ? styles.dotSkills : styles.dotPrompts}`} aria-hidden="true" />
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className={styles.barRight}>
              <span className={styles.status} data-s={status.kind} role="status" aria-live="polite" aria-label={`Estado: ${statusText}`}>
                <i aria-hidden="true" />
                <span>{statusText}</span>
              </span>
              <button
                type="button"
                className={styles.theme}
                onClick={toggleTheme}
                aria-pressed={dark ?? undefined}
                aria-label="Tema oscuro"
                title="Cambiar tema"
              >
                <svg className={styles.moon} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M20 14.5A8 8 0 1 1 9.5 4a6.3 6.3 0 0 0 10.5 10.5z" fill="currentColor" />
                </svg>
                <svg className={styles.sun} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <circle cx="12" cy="12" r="4.2" fill="currentColor" />
                  <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M12 2.5v2.3M12 19.2v2.3M4.4 4.4l1.6 1.6M18 18l1.6 1.6M2.5 12h2.3M19.2 12h2.3M4.4 19.6l1.6-1.6M18 6l1.6-1.6" />
                  </g>
                </svg>
              </button>
            </div>
          </div>
          <div className={styles.loadbar} data-on={status.kind === "busy" ? "true" : undefined} aria-hidden="true" />
        </header>
        <div className={styles.wrap}>{children}</div>
      </div>
    </StatusContext.Provider>
  );
}
