"use client";

import styles from "./_components/studio.module.css";

/** Error recuperable de cualquier pantalla, sin detalles internos. */
export default function AppError({ reset }: { readonly reset: () => void }) {
  return (
    <main className={styles.hero}>
      <div>
        <h1>Nexo no pudo abrir esta pantalla</h1>
        <p className={`${styles.banner} ${styles.bannerError}`} role="alert">Lo que ya estaba guardado no ha cambiado. Inténtalo de nuevo en unos segundos.</p>
        <div className={styles.actions}>
          <button type="button" className={styles.btn} onClick={() => reset()}>Reintentar</button>
        </div>
      </div>
    </main>
  );
}
