import Link from "next/link";

import { SiteHeader } from "./_components/site-header";
import styles from "./page.module.css";

/**
 * Pantalla de entrada (NEXO-PROMPT-201): indica que el primer paso es crear
 * un proyecto de prompt y qué dato hay que preparar. No presenta como
 * disponibles los módulos que aún no existen.
 */
export default function HomePage() {
  return (
    <div className={styles.shell}>
      <SiteHeader />

      <main className={styles.main}>
        <section className={styles.intro} aria-labelledby="intro-title">
          <h1 id="intro-title">Diseña, refina y reutiliza instrucciones para IA</h1>
          <p>
            Nexo guarda tus prompts como proyectos: conserva el texto original y cada versión que
            crees.
          </p>
        </section>

        <section className={styles.module} aria-labelledby="module-title">
          <div className={styles.moduleHeader}>
            <span className={styles.badge}>Primer módulo</span>
          </div>
          <h2 id="module-title">Creador de prompts</h2>
          <p>
            Empieza creando un proyecto de prompt. Después podrás editarlo y guardar cada cambio
            como una versión nueva, sin perder las anteriores.
          </p>

          <h3 className={styles.nextTitle}>Qué necesitas preparar</h3>
          <ol className={styles.steps}>
            <li>
              <strong>Un nombre</strong> para reconocer el proyecto.
            </li>
            <li>
              <strong>Tu prompt base:</strong> la instrucción con la que quieres trabajar, aunque
              esté incompleta.
            </li>
          </ol>

          <Link href="/prompts/new" className={styles.cta}>
            Crear proyecto de prompt
          </Link>
          <p className={styles.ctaNote}>
            En el proyecto podrás analizar tu prompt con un proveedor de IA externo, si el servidor lo
            tiene configurado.
          </p>
        </section>

        <section className={styles.later} aria-labelledby="later-title">
          <h2 id="later-title">Más adelante</h2>
          <p className={styles.laterNote}>Estos módulos todavía no están disponibles.</p>
          <ul>
            <li>
              <strong>Creador de Agent Skills:</strong> convertir prompts validados en capacidades
              reutilizables.
            </li>
            <li>
              <strong>Creador de informes:</strong> generar informes estructurados.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
