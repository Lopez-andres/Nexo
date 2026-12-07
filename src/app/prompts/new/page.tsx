import type { Metadata } from "next";

import { SiteHeader } from "../../_components/site-header";
import styles from "../prompts.module.css";
import { CreateProjectForm } from "./create-project-form";

export const metadata: Metadata = { title: "Nuevo proyecto de prompt · Nexo" };

export default function NewPromptProjectPage() {
  return (
    <>
      <SiteHeader />
      <main className={styles.main}>
        <h1 className={styles.title}>Nuevo proyecto de prompt</h1>
        <p className={styles.lead}>
          Ponle un nombre y pega la instrucción con la que quieres trabajar. Nexo la guardará tal
          cual como texto base y como versión 1; después podrás editarla sin perder ninguna versión.
        </p>
        <CreateProjectForm />
      </main>
    </>
  );
}
