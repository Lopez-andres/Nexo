import styles from "../../_components/studio.module.css";

export default function LoadingPrompt() {
  return (
    <main className={styles.studio}>
      <div className={styles.studioHead}><h1>Abriendo tu prompt…</h1></div>
      <div className={styles.skel} role="status" aria-label="Abriendo tu prompt" style={{ marginTop: 16 }}><i /><i /><i /><i /><i /></div>
    </main>
  );
}
