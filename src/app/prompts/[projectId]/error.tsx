"use client";

import { SiteHeader } from "../../_components/site-header";
import styles from "../prompts.module.css";

/** Error recuperable al cargar el proyecto: no muestra detalles internos. */
export default function PromptProjectError({ reset }: { readonly reset: () => void }) {
  return (
    <>
      <SiteHeader />
      <main className={styles.main}>
        <h1 className={styles.title}>No se pudo cargar el proyecto</h1>
        <p className={styles.errorBanner} role="alert">
          Hubo un problema al leer los datos guardados. Tu proyecto no se ha modificado. Inténtalo
          de nuevo en unos segundos.
        </p>
        <button type="button" className={styles.primary} onClick={() => reset()}>
          Reintentar
        </button>
      </main>
    </>
  );
}
