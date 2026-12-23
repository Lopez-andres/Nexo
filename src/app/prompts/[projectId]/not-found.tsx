import Link from "next/link";

import styles from "../../_components/studio.module.css";

export default function PromptProjectNotFound() {
  return (
    <main className={styles.hero}>
      <div>
        <h1>No encontramos este proyecto</h1>
        <p className={styles.lede}>La dirección no corresponde a ningún proyecto guardado. Comprueba el enlace o empieza uno nuevo.</p>
        <div className={styles.actions}>
          <Link href="/prompts" className={styles.btn}>Crear un prompt</Link>
        </div>
      </div>
    </main>
  );
}
