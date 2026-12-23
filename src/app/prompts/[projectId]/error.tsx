"use client";

import styles from "../../_components/studio.module.css";

/** Error recuperable al abrir un prompt: no muestra detalles internos. */
export default function PromptProjectError({ reset }: { readonly reset: () => void }) {
  return (
    <main className={styles.hero}>
      <div>
        <h1>No se pudo abrir el prompt</h1>
        <p className={`${styles.banner} ${styles.bannerError}`} role="alert">
          Hubo un problema al leer los datos guardados. Tu prompt no ha cambiado. Inténtalo de nuevo en unos segundos.
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.btn} onClick={() => reset()}>Reintentar</button>
        </div>
      </div>
    </main>
  );
}
