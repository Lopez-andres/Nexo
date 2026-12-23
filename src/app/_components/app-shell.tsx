"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { AccountMenu, type AccountView } from "./account-menu";
import { acknowledgeActivity, barStatus, getActivity, getServerActivity, subscribeActivity, type ModuleName } from "./activity";
import styles from "./app-shell.module.css";
import { SoundIcon } from "./icons";
import { isSoundOn, playSound, prepareSounds, setSoundOn, subscribeSound } from "./sounds";

/**
 * Barra superior y estado global (SPEC-UI-001 y SPEC-UI-002): marca, módulos
 * `Prompts · Skills`, qué está haciendo Nexo, sonido y tema claro/oscuro.
 */

const MODES: readonly { readonly href: string; readonly label: string; readonly mode: ModuleName }[] = [
  { href: "/prompts", label: "Prompts", mode: "prompts" },
  { href: "/skills", label: "Skills", mode: "skills" },
];

const THEME_KEY = "nexo-theme";

function currentTheme(): "light" | "dark" {
  const stored = document.documentElement.dataset.theme;
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function AppShell({ account, children }: { readonly account: AccountView | null; readonly children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  // En la entrada no hay módulos a los que ir ni nada que contar.
  const outside = pathname === "/login";
  const mode: ModuleName = pathname.startsWith("/skills") ? "skills" : "prompts";
  const activity = useSyncExternalStore(subscribeActivity, getActivity, getServerActivity);
  const soundOn = useSyncExternalStore(subscribeSound, isSoundOn, () => true);
  const [dark, setDark] = useState<boolean | null>(null);
  // Última pantalla abierta de cada módulo: volver a Prompts o a Skills retoma lo que tenías.
  const [lastPath, setLastPath] = useState<Record<ModuleName, string>>({ prompts: "/prompts", skills: "/skills" });
  // La primera carga no se desliza; los cambios de módulo sí (NEXO-UI-027).
  const [firstMode] = useState(mode);
  const [moved, setMoved] = useState(false);
  if (!moved && mode !== firstMode) setMoved(true);

  useEffect(() => {
    setLastPath((current) => (current[mode] === pathname ? current : { ...current, [mode]: pathname }));
    acknowledgeActivity(mode);
  }, [mode, pathname]);

  const previousMode = useRef(mode);
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    playSound("whoosh");
  }, [mode]);

  useEffect(() => { setDark(currentTheme() === "dark"); }, []);
  useEffect(() => {
    window.addEventListener("pointerdown", prepareSounds, true);
    window.addEventListener("keydown", prepareSounds, true);
    return () => {
      window.removeEventListener("pointerdown", prepareSounds, true);
      window.removeEventListener("keydown", prepareSounds, true);
    };
  }, []);

  const status = barStatus(activity, mode);

  function toggleTheme() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { window.localStorage.setItem(THEME_KEY, next); } catch { /* sin almacenamiento: dura hasta recargar */ }
    setDark(next === "dark");
  }

  function toggleSound() {
    setSoundOn(!soundOn);
    if (soundOn) return;
    prepareSounds();
    playSound("coin");
  }

  return (
    <div className={styles.app} data-mode={mode}>
      <header className={styles.topbar}>
        <div className={styles.barInner}>
          <Link href={outside ? "/login" : "/prompts"} className={styles.brand}>
            <span className={styles.logo} aria-hidden="true" />
            Nexo
          </Link>
          {outside ? <span /> : <nav className={styles.modes} aria-label="Módulos">
            <span className={styles.indicator} data-mode={mode} aria-hidden="true" />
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
          </nav>}
          <div className={styles.barRight}>
            {!outside && <><span className={styles.status} data-s={status.kind} role="status" aria-live="polite" aria-label={`Estado: ${status.text}`}>
              <i aria-hidden="true" />
              <span>{status.text}</span>
            </span>
            <button
              type="button"
              className={styles.theme}
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label="Sonido"
              title={soundOn ? "Silenciar" : "Activar sonido"}
            >
              <SoundIcon on={soundOn} />
            </button></>}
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
            {account && !outside && <AccountMenu account={account} />}
          </div>
        </div>
        <div className={styles.loadbar} data-on={status.kind === "busy" ? "true" : undefined} aria-hidden="true" />
      </header>
      <div className={styles.wrap} data-enter={moved ? (mode === "skills" ? "right" : "left") : undefined}>{children}</div>
    </div>
  );
}
