import styles from "../../_components/studio.module.css";

export type Busy =
  | "analyze" | "decision" | "settings" | "preview" | "rewrite"
  | "diagnose" | "recommend" | "apply" | "variants" | "adjust" | "confirm" | "save";

export type Msg = { readonly kind: "error" | "ok" | "warn"; readonly text: string };

/** Aviso dentro del panel o de la hoja; los errores se anuncian como alerta. */
export function Banner({ message }: { readonly message: Msg | null }) {
  if (!message) return null;
  const tone = message.kind === "error" ? styles.bannerError : message.kind === "warn" ? styles.bannerWarn : styles.bannerOk;
  return (
    <p className={`${styles.banner} ${tone}`} role={message.kind === "error" ? "alert" : "status"}>
      {message.text}
    </p>
  );
}

/** Carga en el lugar del resultado (NEXO-UI-010). */
export function PaneLoad({ text, sub }: { readonly text: string; readonly sub?: string }) {
  return (
    <div className={styles.sheetLoad} role="status">
      <span className={styles.orb} aria-hidden="true"><i /><i /><i /></span>
      <span>
        <strong>{text}</strong>
        {sub && <span className={styles.hint} style={{ display: "block", margin: 0 }}>{sub}</span>}
      </span>
    </div>
  );
}
