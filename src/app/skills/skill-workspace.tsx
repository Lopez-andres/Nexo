"use client";

import { useEffect, useMemo, useState } from "react";

import {
  SKILL_DESCRIPTION_MAX, SKILL_IDEA_MAX, SKILL_NAME_MAX, SKILL_SECTION_KEYS, SKILL_SECTION_MAX, SKILL_VARIANTS_MAX,
  emptySkillSections, hasBlockingIssues, serializeSkillMarkdown, validateSkillDraft,
  type SkillSection, type SkillSectionKey, type SkillSectionStatus,
} from "@/domain/skill";
import type { SkillAnalysis } from "@/domain/skill-analysis";
import { SKILL_TARGETS, skillInstallPaths, skillTargetLabel, type SkillTarget } from "@/domain/skill-targets";

import styles from "../prompts/prompts.module.css";
import { analyzeSkillAction, describeSkillAction } from "./actions";
import { createSkillDownload } from "./export";
import own from "./skills.module.css";

/** Borrador de skill en la página: no se guarda en ningún sitio (SPEC-SKILL-001). */

const SECTION_LABELS: Readonly<Record<SkillSectionKey, string>> = {
  purpose: "Propósito",
  activation: "Cuándo usarla",
  instructions: "Instrucciones",
  outputFormat: "Formato de salida",
  examples: "Ejemplos",
  constraints: "Restricciones",
};

const SECTION_HINTS: Readonly<Record<SkillSectionKey, string>> = {
  purpose: "Para qué sirve la skill.",
  activation: "Cuándo debe activarse el agente y cuándo no.",
  instructions: "Pasos o reglas que debe seguir.",
  outputFormat: "Forma de la respuesta o del archivo que produce.",
  examples: "Ejemplos de entrada y salida.",
  constraints: "Límites y cosas que no debe hacer.",
};

const STATUS_LABELS: Readonly<Record<SkillSectionStatus, string>> = {
  provided: "Tomada de tu idea",
  inferred: "Propuesta por la IA",
  answered: "Escrita por ti",
  omitted: "Omitida",
  missing: "Falta",
};

const NETWORK_FAILURE = "No se pudo completar la acción. Tu borrador sigue en pantalla; inténtalo de nuevo.";

type Sections = Record<SkillSectionKey, SkillSection>;

function snapshotOf(idea: string, name: string, description: string, sections: Sections): string {
  return JSON.stringify({ idea, name, description, sections });
}

const EMPTY_SNAPSHOT = snapshotOf("", "", "", emptySkillSections());

export function SkillWorkspace() {
  const [idea, setIdea] = useState("");
  const [target, setTarget] = useState<SkillTarget>("claude-code");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sections, setSections] = useState<Sections>(emptySkillSections);
  const [questions, setQuestions] = useState<Partial<Record<SkillSectionKey, string>>>({});
  const [busy, setBusy] = useState<"analyze" | "variants" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [variants, setVariants] = useState<string[] | null>(null);
  const [variantChoice, setVariantChoice] = useState<number | null>(null);
  const [variantCount, setVariantCount] = useState(3);
  const [exportedSnapshot, setExportedSnapshot] = useState(EMPTY_SNAPSHOT);

  const draft = useMemo(() => ({ name, description, sections }), [name, description, sections]);
  const issues = useMemo(() => validateSkillDraft(draft), [draft]);
  const blocking = hasBlockingIssues(issues);
  const markdown = useMemo(() => (blocking ? null : serializeSkillMarkdown(draft)), [blocking, draft]);
  const snapshot = snapshotOf(idea, name, description, sections);
  const dirty = snapshot !== exportedSnapshot && snapshot !== EMPTY_SNAPSHOT;

  // El borrador no se guarda: se avisa antes de salir si hay cambios sin descargar.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const issueFor = (field: string) => issues.find((issue) => issue.field === field && issue.level === "error")?.message ?? null;
  const nameError = name.length > 0 ? issueFor("name") : null;
  const descriptionError = description.length > 0 ? issueFor("description") : null;
  const paths = skillInstallPaths(target, issueFor("name") === null ? name : "");

  function applyAnalysis(analysis: SkillAnalysis) {
    setSections((current) => {
      const next = { ...current };
      for (const key of SKILL_SECTION_KEYS) {
        // Lo que el usuario escribió u omitió no se reemplaza.
        if (current[key].status === "answered" || current[key].status === "omitted") continue;
        next[key] = { text: analysis.sections[key].text ?? "", status: analysis.sections[key].status };
      }
      return next;
    });
    setQuestions(Object.fromEntries(SKILL_SECTION_KEYS.flatMap((key) => {
      const question = analysis.sections[key].question;
      return question ? [[key, question]] : [];
    })));
    if (analysis.suggestedName) setName((current) => (current.length > 0 ? current : analysis.suggestedName!));
    if (analysis.suggestedDescription) setDescription((current) => (current.trim().length > 0 ? current : analysis.suggestedDescription!));
  }

  async function analyze() {
    if (idea.trim().length === 0) {
      setError("Describe la idea de la skill antes de analizarla.");
      return;
    }
    setBusy("analyze");
    setError(null);
    setNotice(null);
    try {
      const result = await analyzeSkillAction({ idea, target });
      if (!result.ok) { setError(result.message); return; }
      applyAnalysis(result.data);
      setNotice("Análisis listo. Revisa cada sección: puedes editarla u omitirla.");
    } catch {
      setError(NETWORK_FAILURE);
    } finally {
      setBusy(null);
    }
  }

  async function proposeDescriptions() {
    if (idea.trim().length === 0) {
      setError("Describe la idea de la skill antes de pedir descripciones.");
      return;
    }
    setBusy("variants");
    setError(null);
    setNotice(null);
    try {
      const included = Object.fromEntries(
        SKILL_SECTION_KEYS.filter((key) => sections[key].status !== "omitted" && sections[key].text.trim().length > 0)
          .map((key) => [key, sections[key].text]),
      );
      const result = await describeSkillAction({ idea, target, name, description, sections: included, count: variantCount });
      if (!result.ok) { setError(result.message); return; }
      setVariants(result.data);
      setVariantChoice(null);
    } catch {
      setError(NETWORK_FAILURE);
    } finally {
      setBusy(null);
    }
  }

  function useVariant() {
    if (variants === null || variantChoice === null) return;
    setDescription(variants[variantChoice]!);
    setNotice("Descripción reemplazada por la opción elegida.");
  }

  function editSection(key: SkillSectionKey, text: string) {
    setSections((current) => ({ ...current, [key]: { text, status: text.trim().length > 0 ? "answered" : "missing" } }));
  }

  function toggleOmitted(key: SkillSectionKey) {
    setSections((current) => {
      const section = current[key];
      const status: SkillSectionStatus = section.status === "omitted" ? (section.text.trim().length > 0 ? "answered" : "missing") : "omitted";
      return { ...current, [key]: { ...section, status } };
    });
  }

  function download() {
    if (markdown === null) return;
    const file = createSkillDownload(markdown);
    const url = URL.createObjectURL(file.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.filename;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportedSnapshot(snapshot);
    setError(null);
    setNotice(`Descarga de ${file.filename} iniciada. Guárdalo dentro de una carpeta llamada ${name}.`);
  }

  const blockingIssues = issues.filter((issue) => issue.level === "error");
  const warnings = issues.filter((issue) => issue.level === "warning");

  return (
    <div className={styles.workspace}>
      <section className={styles.card} aria-labelledby="idea-title">
        <div className={styles.cardHeader}><h2 id="idea-title">Idea y destino</h2></div>
        <div className={styles.field}>
          <label htmlFor="skill-idea">Idea de la skill</label>
          <p className={styles.hint}>Qué debería saber hacer tu agente, con tus palabras. La IA solo la lee cuando pulsas «Analizar idea».</p>
          <textarea id="skill-idea" rows={5} maxLength={SKILL_IDEA_MAX} value={idea} onChange={(event) => setIdea(event.target.value)} />
        </div>
        <fieldset className={own.targets}>
          <legend>¿Dónde la vas a usar?</legend>
          {SKILL_TARGETS.map((option) => (
            <label key={option}>
              <input type="radio" name="skill-target" value={option} checked={target === option} onChange={() => setTarget(option)} />
              {skillTargetLabel(option)}
            </label>
          ))}
        </fieldset>
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={() => void analyze()} disabled={busy !== null}>
            {busy === "analyze" ? "Analizando…" : "Analizar idea"}
          </button>
          <span className={styles.hint}>También puedes completar las secciones a mano.</span>
        </div>
      </section>

      {busy !== null && <p className={styles.loading} role="status">{busy === "analyze" ? "Analizando la idea…" : "Generando descripciones…"}</p>}
      {error && <p className={styles.errorBanner} role="alert">{error}</p>}
      {notice && !error && <p className={styles.successBanner} role="status">{notice}</p>}

      <section className={styles.card} aria-labelledby="metadata-title">
        <div className={styles.cardHeader}><h2 id="metadata-title">Nombre y descripción</h2></div>
        <p className={styles.hint}>Son los dos datos que exige el estándar Agent Skills; con ellos el agente decide cuándo usar la skill.</p>
        <div className={styles.field}>
          <label htmlFor="skill-name">Nombre</label>
          <input
            id="skill-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "skill-name-error skill-name-count" : "skill-name-count"}
          />
          <p id="skill-name-count" className={styles.hint}>Minúsculas, números y guiones · {name.length}/{SKILL_NAME_MAX}</p>
          {nameError && <p id="skill-name-error" className={styles.fieldError} role="alert">{nameError}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="skill-description">Descripción</label>
          <textarea
            id="skill-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            aria-invalid={descriptionError ? true : undefined}
            aria-describedby={descriptionError ? "skill-description-error skill-description-count" : "skill-description-count"}
          />
          <p id="skill-description-count" className={styles.hint}>Qué hace y cuándo usarla · {description.length}/{SKILL_DESCRIPTION_MAX}</p>
          {descriptionError && <p id="skill-description-error" className={styles.fieldError} role="alert">{descriptionError}</p>}
        </div>
        <div className={own.inline}>
          <label htmlFor="variant-count">Opciones de descripción</label>
          <select id="variant-count" value={variantCount} onChange={(event) => setVariantCount(Number(event.target.value))} disabled={busy !== null}>
            {Array.from({ length: SKILL_VARIANTS_MAX }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
          <button type="button" className={styles.secondary} onClick={() => void proposeDescriptions()} disabled={busy !== null}>
            {busy === "variants" ? "Proponiendo…" : "Proponer descripciones"}
          </button>
        </div>
        {variants && (
          <div className={own.variants}>
            <fieldset className={styles.improvementOptions}>
              <legend>Elige una opción para reemplazar la descripción actual.</legend>
              {variants.map((variant, index) => (
                <label key={variant}>
                  <input type="radio" name="description-variant" checked={variantChoice === index} onChange={() => setVariantChoice(index)} />
                  <span><strong>Opción {index + 1}:</strong> {variant}</span>
                </label>
              ))}
            </fieldset>
            <div className={styles.actions}>
              <button type="button" className={styles.secondary} onClick={useVariant} disabled={variantChoice === null}>Usar esta descripción</button>
              <button type="button" className={styles.secondary} onClick={() => { setVariants(null); setVariantChoice(null); }}>Descartar opciones</button>
            </div>
          </div>
        )}
      </section>

      <section className={styles.card} aria-labelledby="sections-title">
        <div className={styles.cardHeader}><h2 id="sections-title">Secciones</h2></div>
        <p className={styles.hint}>Todas son opcionales. Las omitidas o vacías no aparecen en el archivo.</p>
        {SKILL_SECTION_KEYS.map((key) => {
          const section = sections[key];
          const omitted = section.status === "omitted";
          const sectionError = issueFor(key);
          return (
            <div key={key} className={own.section}>
              <div className={own.sectionHeader}>
                <label htmlFor={`section-${key}`}>{SECTION_LABELS[key]}</label>
                <span className={styles.tagMuted}>{STATUS_LABELS[section.status]}</span>
                <button type="button" className={own.link} onClick={() => toggleOmitted(key)} aria-label={`${omitted ? "Incluir" : "Omitir"} sección ${SECTION_LABELS[key]}`}>
                  {omitted ? "Incluir" : "Omitir"}
                </button>
              </div>
              <p className={styles.hint}>{questions[key] && !omitted ? questions[key] : SECTION_HINTS[key]}</p>
              <textarea
                id={`section-${key}`}
                rows={omitted ? 2 : 4}
                value={section.text}
                onChange={(event) => editSection(key, event.target.value)}
                disabled={omitted}
                aria-invalid={sectionError ? true : undefined}
              />
              <p className={styles.hint}>{section.text.length}/{SKILL_SECTION_MAX}</p>
              {sectionError && !omitted && <p className={styles.fieldError} role="alert">{sectionError}</p>}
            </div>
          );
        })}
      </section>

      <section className={styles.card} aria-labelledby="export-title">
        <div className={styles.cardHeader}><h2 id="export-title">Vista previa y descarga</h2></div>
        {blockingIssues.length > 0 && (
          <div className={styles.notice} role="status">
            <p className={own.noticeTitle}>Para descargar falta:</p>
            <ul>{blockingIssues.map((issue) => <li key={`${issue.field}-${issue.message}`}>{issue.message}</li>)}</ul>
          </div>
        )}
        {warnings.map((issue) => <p key={issue.message} className={styles.notice}>{issue.message}</p>)}
        {markdown !== null && <pre className={styles.readonlyText} aria-label="Vista previa de SKILL.md">{markdown}</pre>}
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={download} disabled={markdown === null}>Descargar SKILL.md</button>
          {dirty && markdown !== null && <span className={styles.hint}>Hay cambios sin descargar.</span>}
        </div>
        <section className={own.paths} aria-labelledby="paths-title">
          <h3 id="paths-title">Dónde instalarla en {skillTargetLabel(target)}</h3>
          <p className={styles.hint}>Crea una carpeta con el nombre de la skill y guarda dentro el archivo SKILL.md.</p>
          <p>Para todos tus proyectos:</p>
          <ul>{paths.user.map((path) => <li key={path}><code>{path}</code></li>)}</ul>
          <p>Solo para un proyecto (desde su carpeta raíz):</p>
          <ul>{paths.project.map((path) => <li key={path}><code>{path}</code></li>)}</ul>
        </section>
      </section>
    </div>
  );
}
