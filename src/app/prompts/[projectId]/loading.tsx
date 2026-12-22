import styles from "../../_components/studio.module.css";

export default function LoadingPromptProject() {
  return (
    <main className={styles.studio}>
      <div className={styles.studioHead}><h1>Cargando el proyecto…</h1></div>
      <div className={styles.skel} role="status" aria-label="Cargando el proyecto"><i /><i /><i /><i /><i /></div>
    </main>
  );
}
