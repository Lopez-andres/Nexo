import { SiteHeader } from "../../_components/site-header";
import styles from "../prompts.module.css";

export default function LoadingPromptProject() {
  return (
    <>
      <SiteHeader />
      <main className={styles.main}>
        <p className={styles.loading} role="status">
          Cargando el proyecto…
        </p>
      </main>
    </>
  );
}
