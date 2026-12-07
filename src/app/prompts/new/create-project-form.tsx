"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { createProjectAction } from "../actions";
import { SAVE_FAILURE_MESSAGE, validateProjectFields, type FieldErrors } from "../handlers";
import styles from "../prompts.module.css";

/**
 * Formulario de creación. Los campos son controlados: ni un error de
 * validación ni un fallo de guardado borran lo que el usuario escribió
 * (NEXO-PROMPT-202 y 207).
 */
export function CreateProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [baseText, setBaseText] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validateProjectFields({ name, baseText });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    startTransition(async () => {
      try {
        const result = await createProjectAction({ name, baseText });
        if (result.ok) {
          router.push(`/prompts/${result.data.projectId}`);
        } else if (result.kind === "validation") {
          setFieldErrors(result.fieldErrors);
        } else {
          setFormError(result.message);
        }
      } catch {
        // Fallo de red o del servidor: el texto permanece en el formulario.
        setFormError(SAVE_FAILURE_MESSAGE);
      }
    });
  }

  return (
    <form className={styles.card} onSubmit={onSubmit} noValidate>
      <div className={styles.field}>
        <label htmlFor="project-name">Nombre del proyecto</label>
        <input
          id="project-name"
          name="name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Por ejemplo: Resumen de artículos"
          aria-invalid={fieldErrors.name ? true : undefined}
          aria-describedby={fieldErrors.name ? "project-name-error" : undefined}
          disabled={isPending}
        />
        {fieldErrors.name && (
          <p id="project-name-error" className={styles.fieldError} role="alert">
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor="project-base-text">Prompt base</label>
        <p id="project-base-text-hint" className={styles.hint}>
          La instrucción original, aunque esté incompleta. Se conserva exactamente como la escribas.
        </p>
        <textarea
          id="project-base-text"
          name="baseText"
          rows={10}
          value={baseText}
          onChange={(event) => setBaseText(event.target.value)}
          aria-invalid={fieldErrors.baseText ? true : undefined}
          aria-describedby={
            fieldErrors.baseText
              ? "project-base-text-hint project-base-text-error"
              : "project-base-text-hint"
          }
          disabled={isPending}
        />
        {fieldErrors.baseText && (
          <p id="project-base-text-error" className={styles.fieldError} role="alert">
            {fieldErrors.baseText}
          </p>
        )}
      </div>

      {formError && (
        <p className={styles.errorBanner} role="alert">
          {formError}
        </p>
      )}

      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={isPending}>
          {isPending ? "Creando proyecto…" : "Crear proyecto"}
        </button>
      </div>
    </form>
  );
}
