import Link from "next/link";

import styles from "../../_components/studio.module.css";

export default function PromptProjectNotFound() {
  return (
    <main className={styles.hero}>
      <div>
        <h1>Este prompt ya no está</h1>
        <p className={styles.lede}>La dirección no corresponde a ningún prompt guardado. Nexo conserva los últimos 10: es posible que se borrara al crear otro.</p>
        <div className={styles.actions}>
          <Link href="/prompts" className={styles.btn}>Crear un prompt</Link>
        </div>
      </div>
    </main>
  );
}
