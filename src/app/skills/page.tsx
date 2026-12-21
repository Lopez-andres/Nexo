import type { Metadata } from "next";

import { SiteHeader } from "../_components/site-header";
import styles from "../prompts/prompts.module.css";
import { SkillWorkspace } from "./skill-workspace";

export const metadata: Metadata = { title: "Creador de Agent Skills · Nexo" };

/**
 * Creador de Agent Skills (SPEC-SKILL-001): de una idea a un `SKILL.md`
 * descargable. No guarda nada; el borrador vive en esta página.
 */
export default function SkillsPage() {
  return (
    <>
      <SiteHeader />
      <main className={styles.main}>
        <p className={styles.eyebrow}>Creador de Agent Skills</p>
        <h1 className={styles.title}>Convierte una idea en una skill</h1>
        <p className={styles.lead}>
          Describe qué debería saber hacer tu agente, elige dónde lo vas a usar y descarga un SKILL.md
          listo para instalar. Nexo no guarda el borrador: si cierras la página, se pierde.
        </p>
        <SkillWorkspace />
      </main>
    </>
  );
}
