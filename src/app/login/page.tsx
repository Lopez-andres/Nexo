import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ConfigurationError, readAuthMode, requireGoogleAuthConfiguration } from "@/config/env";
import { UnauthenticatedError } from "@/domain/errors";
import { requireAccess } from "@/infrastructure/composition";

import { GoogleButton } from "./google-button";
import { loginErrorMessage, safeDestination } from "./login-state";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Entrar · Nexo" };
export const dynamic = "force-dynamic";

type Entry = "google" | "local-only" | "unconfigured";

async function resolveEntry(): Promise<Entry | "allowed"> {
  try {
    await requireAccess();
    return "allowed";
  } catch (error) {
    if (!(error instanceof UnauthenticatedError || error instanceof ConfigurationError)) throw error;
  }
  try {
    if (readAuthMode() === "local") return "local-only";
    requireGoogleAuthConfiguration();
    return "google";
  } catch (error) {
    if (!(error instanceof ConfigurationError)) throw error;
    // Quien administra ve en el registro qué variable falta; quien visita, no.
    console.error(`[auth] ${error.message}`);
    return "unconfigured";
  }
}

const NOTICES: Record<Exclude<Entry, "google">, string> = {
  "local-only": "Este Nexo está en modo local: solo se puede abrir desde el equipo donde se ejecuta.",
  unconfigured: "El inicio de sesión todavía no está configurado en este servidor.",
};

const SAMPLE = [
  ["## Rol", true], ["Eres editor de divulgación científica.", false], ["", false],
  ["## Tarea", true], ["Resume el artículo en cinco ideas", false], ["para alguien sin formación técnica.", false], ["", false],
  ["## Formato", true], ["Lista numerada, una frase por idea.", false],
] as const;

/** Entrada de Nexo (SPEC-AUTH-001). */
export default async function LoginPage({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next, error } = await searchParams;
  const destination = safeDestination(next);
  const entry = await resolveEntry();
  if (entry === "allowed") redirect(destination);
  const message = loginErrorMessage(error);

  return (
    <main className={styles.login}>
      <section className={styles.entry}>
        <h1>Entra a Nexo</h1>
        <p className={styles.lede}>Convierte una idea en un prompt completo o en una skill lista para usar, paso a paso y con ayuda de la IA.</p>
        {entry === "google" ? (
          <>
            {message && <p className={styles.error} role="alert">{message}</p>}
            <GoogleButton destination={destination} />
            <p className={styles.privacy}>Nexo guarda tu nombre y tu correo para reconocer tu cuenta. No accede a tu Gmail, a tu Drive ni a tus contactos.</p>
          </>
        ) : <p className={styles.notice} role="status">{NOTICES[entry]}</p>}
      </section>
      <div className={styles.sample} aria-hidden="true">
        <div className={styles.sampleIdea}>«necesito que resuma artículos»</div>
        <ol className={styles.sampleSheet}>
          {SAMPLE.map(([line, heading], index) => <li key={index} data-heading={heading || undefined}>{line || "\u00a0"}</li>)}
        </ol>
      </div>
    </main>
  );
}
