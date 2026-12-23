import type { ReactNode } from "react";

import styles from "./studio.module.css";

export interface BannerMessage { readonly kind: "error" | "ok" | "warn"; readonly text: string }

/** Aviso en el lugar donde ocurre; los errores se anuncian como alerta. */
export function Banner({ message, children }: { readonly message: BannerMessage | null; readonly children?: ReactNode }) {
  if (!message) return null;
  const tone = message.kind === "error" ? styles.bannerError : message.kind === "warn" ? styles.bannerWarn : styles.bannerOk;
  return (
    <div className={`${styles.banner} ${tone}`} role={message.kind === "error" ? "alert" : "status"}>
      {message.text}
      {children && <div className={styles.bannerActions}>{children}</div>}
    </div>
  );
}
