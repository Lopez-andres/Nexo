"use client";

import { useEffect, useRef, useState } from "react";

import { saveBeforeSignOut } from "./before-sign-out";
import styles from "./app-shell.module.css";

export interface AccountView { readonly name: string; readonly email: string }

/** Cuenta con la sesión abierta y su salida. En modo local no aparece. */
export function AccountMenu({ account }: { readonly account: AccountView }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "unsaved" | "error">("idle");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = account.name || account.email;

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function signOut() {
    if (state === "busy") return;
    const force = state === "unsaved";
    setState("busy");
    if (!force && !await saveBeforeSignOut()) return setState("unsaved");
    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!response.ok) throw new Error("sign_out_failed");
      // Carga completa: lo que estaba abierto en memoria no pasa a la siguiente cuenta.
      window.location.assign("/login");
    } catch {
      setState("error");
    }
  }

  return (
    <div className={styles.account} ref={root}>
      <button ref={trigger} type="button" className={styles.avatar} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="account-panel" aria-label={`Cuenta de ${label}`}>
        <span aria-hidden="true">{[...label][0]?.toLocaleUpperCase("es")}</span>
      </button>
      {open && (
        <div id="account-panel" className={styles.accountPanel}>
          {account.name && <strong>{account.name}</strong>}
          <span>{account.email}</span>
          {state === "unsaved" && <p role="alert">Hay un prompt con cambios sin guardar. Si sales ahora, se pierden.</p>}
          {state === "error" && <p role="alert">No se pudo cerrar la sesión. Inténtalo de nuevo.</p>}
          <button type="button" onClick={signOut} aria-busy={state === "busy"}>{state === "busy" ? "Cerrando…" : state === "unsaved" ? "Salir sin guardar" : "Cerrar sesión"}</button>
        </div>
      )}
    </div>
  );
}
