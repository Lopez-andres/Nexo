import Link from "next/link";

import { SiteHeader } from "../../_components/site-header";
import styles from "../prompts.module.css";

export default function PromptProjectNotFound() {
  return (
    <>
      <SiteHeader />
      <main className={styles.main}>
        <h1 className={styles.title}>No encontramos este proyecto</h1>
        <p className={styles.lead}>
          La dirección no corresponde a ningún proyecto guardado. Comprueba el enlace o crea un
          proyecto nuevo.
        </p>
        <Link href="/prompts/new" className={styles.primary}>
          Crear proyecto de prompt
        </Link>
      </main>
    </>
  );
}
