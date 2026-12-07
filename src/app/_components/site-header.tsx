import Link from "next/link";

import styles from "./site-header.module.css";

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.brand}>
        Nexo
      </Link>
      <span className={styles.stage}>Versión inicial</span>
    </header>
  );
}
