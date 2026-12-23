"use client";

import { useEffect, useMemo, useState } from "react";

import {
  SKILL_DESCRIPTION_MAX, SKILL_IDEA_MAX, SKILL_NAME_MAX, SKILL_SECTION_KEYS, SKILL_SECTION_MAX, SKILL_VARIANTS_MAX,
  emptySkillSections, hasBlockingIssues, serializeSkillMarkdown, validateSkillDraft,
  type SkillSection, type SkillSectionKey, type SkillSectionStatus,
} from "@/domain/skill";
import type { SkillAnalysis } from "@/domain/skill-analysis";
import { SKILL_TARGETS, skillInstallPaths, skillTargetLabel, type SkillTarget } from "@/domain/skill-targets";

import { startActivity, type Outcome } from "../_components/activity";
import styles from "../_components/studio.module.css";
import { analyzeSkillAction, describeSkillAction } from "./actions";
import { createSkillDownload } from "./export";

/**
 * Creador de skills en una sola pantalla (SPEC-SKILL-001 con el patrón de
 * SPEC-UI-001). El borrador vive solo en esta página: no se guarda.
 */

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
const EXAMPLE_IDEA = "Quiero una skill que revise pull requests de TypeScript: que señale errores de tipos, código duplicado y pruebas faltantes, y deje un resumen corto con lo más grave primero.";

type Sections = Record<SkillSectionKey, SkillSection>;
/** Pasos del panel: las seis secciones y, al final, nombre y descripción. */
type Step = SkillSectionKey | "meta";
const STEPS: readonly Step[] = [...SKILL_SECTION_KEYS, "meta"];
type Msg = { readonly kind: "error" | "ok"; readonly text: string };

function snapshotOf(idea: string, name: string, description: string, sections: Sections): string {
  return JSON.stringify({ idea, name, description, sections });
}

const EMPTY_SNAPSHOT = snapshotOf("", "", "", emptySkillSections());

/**
 * El borrador vive en memoria mientras la pestaña esté abierta: ir a Prompts y
 * volver no lo pierde. Nunca se guarda en el disco ni en el servidor.
 */
interface SkillMemory {
  started: boolean; idea: string; target: SkillTarget; name: string; description: string; sections: Sections;
  questions: Partial<Record<SkillSectionKey, string>>; step: Step; variants: string[] | null; variantChoice: number | null;
  variantCount: number; exportedSnapshot: string;
}
let skillMemory: SkillMemory | null = null;
let finishActivity: ((outcome: Outcome) => void) | null = null;

function Banner({ message }: { readonly message: Msg | null }) {
  if (!message) return null;
  return (
    <p className={`${styles.banner} ${message.kind === "error" ? styles.bannerError : styles.bannerOk}`} role={message.kind === "error" ? "alert" : "status"}>
      {message.text}
    </p>
  );
}

export function SkillWorkspace() {
  const setStatus = (status: { kind: "busy" | "idle" | "error"; text?: string }) => {
    if (status.kind === "busy") finishActivity = startActivity("skills", status.text ?? "Trabajando…");
    else finishActivity?.(status.kind === "error" ? "error" : "ok");
  };
  const [memory] = useState(() => skillMemory);
  const [started, setStarted] = useState(memory?.started ?? false);
  const [idea, setIdea] = useState(memory?.idea ?? "");
  const [target, setTarget] = useState<SkillTarget>(memory?.target ?? "claude-code");
  const [name, setName] = useState(memory?.name ?? "");
  const [description, setDescription] = useState(memory?.description ?? "");
  const [sections, setSections] = useState<Sections>(() => memory?.sections ?? emptySkillSections());
  const [questions, setQuestions] = useState<Partial<Record<SkillSectionKey, string>>>(memory?.questions ?? {});
  const [step, setStep] = useState<Step>(memory?.step ?? "purpose");
  const [busy, setBusy] = useState<"analyze" | "variants" | null>(null);
  const [message, setMessage] = useState<Msg | null>(null);
  const [variants, setVariants] = useState<string[] | null>(memory?.variants ?? null);
  const [variantChoice, setVariantChoice] = useState<number | null>(memory?.variantChoice ?? null);
  const [variantCount, setVariantCount] = useState(memory?.variantCount ?? 3);
  const [exportedSnapshot, setExportedSnapshot] = useState(memory?.exportedSnapshot ?? EMPTY_SNAPSHOT);

  useEffect(() => {
    skillMemory = { started, idea, target, name, description, sections, questions, step, variants, variantChoice, variantCount, exportedSnapshot };
  }, [started, idea, target, name, description, sections, questions, step, variants, variantChoice, variantCount, exportedSnapshot]);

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
  const blockingIssues = issues.filter((issue) => issue.level === "error");
  const warnings = issues.filter((issue) => issue.level === "warning");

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
    // Se empieza por la primera sección que falta, como en el creador de prompts.
    const firstMissing = SKILL_SECTION_KEYS.find((key) => analysis.sections[key].status === "missing");
    setStep(firstMissing ?? "purpose");
  }

  async function analyze() {
    if (idea.trim().length === 0) {
      setMessage({ kind: "error", text: "Describe la idea de la skill antes de analizarla." });
      return;
    }
    setBusy("analyze");
    setMessage(null);
    setStatus({ kind: "busy", text: "Analizando la idea…" });
    try {
      const result = await analyzeSkillAction({ idea, target });
      if (!result.ok) {
        setStatus({ kind: "error", text: "Revisa el aviso" });
        setMessage({ kind: "error", text: result.message });
        return;
      }
      applyAnalysis(result.data);
      setStarted(true);
      setStatus({ kind: "idle" });
      setMessage({ kind: "ok", text: "Análisis listo. Revisa cada sección: puedes editarla u omitirla." });
    } catch {
      setStatus({ kind: "error", text: "Revisa el aviso" });
      setMessage({ kind: "error", text: NETWORK_FAILURE });
    } finally {
      setBusy(null);
    }
  }

  async function proposeDescriptions() {
    if (idea.trim().length === 0) {
      setMessage({ kind: "error", text: "Describe la idea de la skill antes de pedir descripciones." });
      return;
    }
    setBusy("variants");
    setMessage(null);
    setStatus({ kind: "busy", text: "Proponiendo descripciones…" });
    try {
      const included = Object.fromEntries(
        SKILL_SECTION_KEYS.filter((key) => sections[key].status !== "omitted" && sections[key].text.trim().length > 0)
          .map((key) => [key, sections[key].text]),
      );
      const result = await describeSkillAction({ idea, target, name, description, sections: included, count: variantCount });
      if (!result.ok) {
        setStatus({ kind: "error", text: "Revisa el aviso" });
        setMessage({ kind: "error", text: result.message });
        return;
      }
      setStatus({ kind: "idle" });
      setVariants(result.data);
      setVariantChoice(null);
    } catch {
      setStatus({ kind: "error", text: "Revisa el aviso" });
      setMessage({ kind: "error", text: NETWORK_FAILURE });
    } finally {
      setBusy(null);
    }
  }

  function useVariant() {
    if (variants === null || variantChoice === null) return;
    setDescription(variants[variantChoice]!);
    setMessage({ kind: "ok", text: "Descripción reemplazada por la opción elegida." });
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

  function restart() {
    if (dirty && !window.confirm("Se perderá el borrador que no has descargado. ¿Empezar de nuevo?")) return;
    setStarted(false);
    setIdea("");
    setName("");
    setDescription("");
    setSections(emptySkillSections());
    setQuestions({});
    setVariants(null);
    setVariantChoice(null);
    setMessage(null);
    setStep("purpose");
    setExportedSnapshot(EMPTY_SNAPSHOT);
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
    setMessage({ kind: "ok", text: `Descarga de ${file.filename} iniciada. Guárdalo dentro de una carpeta llamada ${name}.` });
  }

  const targetChoices = (
    <fieldset className={styles.choices}>
      <legend>¿Dónde la vas a usar?</legend>
      {SKILL_TARGETS.map((option) => (
        <label key={option} className={styles.choice}>
          <input type="radio" name="skill-target" value={option} checked={target === option} onChange={() => setTarget(option)} />
          {skillTargetLabel(option)}
        </label>
      ))}
    </fieldset>
  );

  if (!started) {
    return (
      <main className={styles.hero}>
        <div>
          <h1>Creador de skills</h1>
          <p className={styles.lede}>
            Describe qué debería saber hacer tu agente. Lo ordeno en las secciones del estándar Agent Skills y te
            entrego un SKILL.md listo para instalar. No guardo el borrador.
          </p>
        </div>
        <div className={styles.heroCard} aria-busy={busy !== null}>
          <label className={styles.lab} htmlFor="skill-idea">Idea de la skill</label>
          <textarea
            id="skill-idea"
            className={`${styles.textarea} ${styles.base}`}
            maxLength={SKILL_IDEA_MAX}
            placeholder="Ej.: una skill que revise contratos y marque las cláusulas de riesgo."
            value={idea}
            onChange={(event) => setIdea(event.target.value)}
            disabled={busy !== null}
          />
          <p className={styles.counter}>{idea.length}/{SKILL_IDEA_MAX.toLocaleString("es")}</p>
          {targetChoices}
          <div className={styles.actions}>
            <button type="button" className={styles.btn} onClick={() => void analyze()} disabled={busy !== null}>
              {busy === "analyze" ? "Analizando…" : "Analizar idea"}
            </button>
            <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => setIdea(EXAMPLE_IDEA)} disabled={busy !== null}>Cargar ejemplo</button>
            <button type="button" className={styles.link} onClick={() => setStarted(true)} disabled={busy !== null}>Escribirla a mano</button>
          </div>
          <p className={styles.hint}>La IA solo lee tu idea cuando pulsas «Analizar idea».</p>
          <Banner message={message} />
          {busy === "analyze" && (
            <div className={styles.loadScreen} role="status">
              <div className={styles.loadCard}>
                <span className={styles.orb} aria-hidden="true"><i /><i /><i /></span>
                <span className={styles.loadMsg}>Analizando tu idea…</span>
                <span className={styles.hint}>Ordeno las seis secciones y propongo nombre y descripción.</span>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  }

  const index = STEPS.indexOf(step);
  const activeKey: SkillSectionKey = step === "meta" ? "purpose" : step;
  const section = sections[activeKey];
  const omitted = section.status === "omitted";
  const sectionError = issueFor(activeKey);
  const metaReady = !issueFor("name") && !issueFor("description");
  const withContent = SKILL_SECTION_KEYS.filter((key) => sections[key].status !== "omitted" && sections[key].text.trim().length > 0).length;
  const disabled = busy !== null;

  return (
    <main className={styles.studio}>
      <div className={styles.studioHead}>
        <h1>{name || "Skill sin nombre"}</h1>
        <button type="button" className={styles.link} onClick={restart}>Empezar de nuevo</button>
      </div>

      <ul className={styles.strip} aria-label="Secciones de la skill">
        {SKILL_SECTION_KEYS.map((key) => {
          const item = sections[key];
          const state = item.status === "omitted" ? "skipped" : item.text.trim().length > 0 ? "filled" : "missing";
          const label = state === "skipped" ? "omitida" : state === "filled" ? "con contenido" : "vacía";
          return (
            <li key={key}>
              <button
                type="button"
                className={styles.pill}
                data-s={state}
                aria-current={step === key ? "true" : undefined}
                onClick={() => setStep(key)}
              >
                {state === "filled" && <span className={styles.pillMark} aria-hidden="true">✓</span>}
                {state === "missing" && <span className={styles.pillDot} aria-hidden="true" />}
                {state === "skipped" && <span className={styles.pillMark} aria-hidden="true">–</span>}
                {SECTION_LABELS[key]}
                <span className={styles.srOnly}>: {label}</span>
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" className={styles.pill} data-s={metaReady ? "filled" : "missing"} aria-current={step === "meta" ? "true" : undefined} onClick={() => setStep("meta")}>
            {metaReady ? <span className={styles.pillMark} aria-hidden="true">✓</span> : <span className={styles.pillDot} aria-hidden="true" />}
            Nombre y descripción
            <span className={styles.srOnly}>: {metaReady ? "listos" : "faltan"}</span>
          </button>
        </li>
      </ul>

      <div className={styles.work}>
        <div className={styles.left}>
          <section id="skill-panel" className={styles.panel} aria-label="Partes de la skill" aria-busy={disabled}>
            {step !== "meta" ? (
              <>
                <div className={styles.paneScroll}>
                  <p className={styles.statusLine}>Paso {index + 1} de {STEPS.length} · {withContent} {withContent === 1 ? "sección" : "secciones"} con contenido</p>
                  <h2>{SECTION_LABELS[activeKey]}</h2>
                  <p className={styles.hint}>{STATUS_LABELS[section.status]}</p>
                  <p className={styles.q}>{questions[activeKey] && !omitted ? questions[activeKey] : SECTION_HINTS[activeKey]}</p>
                  <div className={styles.custom}>
                    <label className={styles.srOnly} htmlFor={`section-${activeKey}`}>{SECTION_LABELS[activeKey]}</label>
                    <textarea
                      id={`section-${activeKey}`}
                      className={styles.textarea}
                      style={{ minHeight: 180 }}
                      value={section.text}
                      onChange={(event) => editSection(activeKey, event.target.value)}
                      disabled={omitted}
                      aria-invalid={sectionError ? true : undefined}
                      placeholder={omitted ? "Sección omitida: no aparece en el archivo." : "Escribe aquí. Todas las secciones son opcionales."}
                    />
                    <p className={styles.counter}>{section.text.length}/{SKILL_SECTION_MAX.toLocaleString("es")}</p>
                    {sectionError && !omitted && <p className={styles.fieldError} role="alert">{sectionError}</p>}
                  </div>
                  <Banner message={message} />
                </div>
                <div className={styles.stepnav}>
                  {index > 0 && <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => setStep(STEPS[index - 1]!)}>Atrás</button>}
                  <span className={styles.grow} />
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.ghost}`}
                    onClick={() => toggleOmitted(activeKey)}
                    aria-label={`${omitted ? "Incluir" : "Omitir"} sección ${SECTION_LABELS[activeKey]}`}
                  >
                    {omitted ? "Incluir" : "Omitir"}
                  </button>
                  <button type="button" className={styles.btn} onClick={() => setStep(STEPS[index + 1]!)}>Siguiente</button>
                </div>
              </>
            ) : (
              <>
              <div className={styles.paneScroll}>
                <p className={styles.statusLine}>Paso {STEPS.length} de {STEPS.length}</p>
                {busy === "variants" && (
                  <div className={styles.sheetLoad} role="status">
                    <span className={styles.orb} aria-hidden="true"><i /><i /><i /></span>
                    <strong>Proponiendo descripciones…</strong>
                  </div>
                )}
                <h2>Nombre y descripción</h2>
                <p className={styles.hint}>Son los dos datos que exige el estándar; con ellos el agente decide cuándo usar la skill.</p>
                <div className={styles.field}>
                  <label className={styles.lab} htmlFor="skill-name">Nombre</label>
                  <input
                    id="skill-name"
                    className={styles.input}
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
                  <label className={styles.lab} htmlFor="skill-description">Descripción</label>
                  <textarea
                    id="skill-description"
                    className={styles.textarea}
                    rows={4}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    aria-invalid={descriptionError ? true : undefined}
                    aria-describedby={descriptionError ? "skill-description-error skill-description-count" : "skill-description-count"}
                  />
                  <p id="skill-description-count" className={styles.hint}>Qué hace y cuándo usarla · {description.length}/{SKILL_DESCRIPTION_MAX}</p>
                  {descriptionError && <p id="skill-description-error" className={styles.fieldError} role="alert">{descriptionError}</p>}
                </div>
                <div className={styles.inline}>
                  <label className={styles.lab} htmlFor="variant-count" style={{ margin: 0 }}>Opciones de descripción</label>
                  <select id="variant-count" className={styles.select} value={variantCount} onChange={(event) => setVariantCount(Number(event.target.value))} disabled={disabled}>
                    {Array.from({ length: SKILL_VARIANTS_MAX }, (_, position) => position + 1).map((count) => <option key={count} value={count}>{count}</option>)}
                  </select>
                  <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void proposeDescriptions()} disabled={disabled}>
                    {busy === "variants" ? "Proponiendo…" : "Proponer descripciones"}
                  </button>
                </div>
                {variants && (
                  <>
                    <fieldset className={styles.opts}>
                      <legend className={styles.hint}>Elige una opción para reemplazar la descripción actual.</legend>
                      {variants.map((variant, position) => (
                        <label key={variant} className={styles.opt}>
                          <input type="radio" name="description-variant" checked={variantChoice === position} onChange={() => setVariantChoice(position)} />
                          <span><strong>Opción {position + 1}:</strong> {variant}</span>
                        </label>
                      ))}
                    </fieldset>
                    <div className={styles.actions}>
                      <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={useVariant} disabled={variantChoice === null}>Usar esta descripción</button>
                      <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => { setVariants(null); setVariantChoice(null); }}>Descartar opciones</button>
                    </div>
                  </>
                )}
                <Banner message={message} />
              </div>
              <div className={styles.stepnav}>
                <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => setStep(STEPS[STEPS.length - 2]!)}>Atrás</button>
                <span className={styles.grow} />
                <span className={styles.hint}>{markdown === null ? "Completa nombre y descripción para descargar." : "Listo: descárgalo desde la hoja."}</span>
              </div>
              </>
            )}
          </section>
        </div>

        <section className={styles.sheet} aria-labelledby="sheet-title">
          <div className={styles.sheetHead}>
            <h2 id="sheet-title">SKILL.md</h2>
            <div className={styles.sheetCtrl}>
              <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={download} disabled={markdown === null}>Descargar SKILL.md</button>
            </div>
          </div>
          <div className={styles.sheetScroll}>
            <ul className={styles.valid} aria-label="Validación">
              {blockingIssues.map((issue) => <li key={`${issue.field}-${issue.message}`} data-level="error"><span aria-hidden="true">✕</span>{issue.message}</li>)}
              {warnings.map((issue) => <li key={issue.message} data-level="warning"><span aria-hidden="true">!</span>{issue.message}</li>)}
              {blockingIssues.length === 0 && <li><span aria-hidden="true">✓</span>Cumple el estándar Agent Skills</li>}
            </ul>
            {markdown !== null
              ? <pre className={styles.out} style={{ marginTop: 14 }} aria-label="Vista previa de SKILL.md">{markdown}</pre>
              : <p className={styles.hint} style={{ marginTop: 14 }}>Completa el nombre y la descripción para ver el archivo.</p>}
            {dirty && markdown !== null && <p className={styles.hint}>Hay cambios sin descargar.</p>}

            <section className={`${styles.details} ${styles.paths}`} aria-labelledby="paths-title">
              <h3 id="paths-title" style={{ margin: 0 }}>Dónde instalarla en {skillTargetLabel(target)}</h3>
              {targetChoices}
              <p className={styles.hint}>Crea una carpeta con el nombre de la skill y guarda dentro el archivo SKILL.md.</p>
              <p className={styles.hint}>Para todos tus proyectos:</p>
              <ul>{paths.user.map((path) => <li key={path}><code>{path}</code></li>)}</ul>
              <p className={styles.hint}>Solo para un proyecto (desde su carpeta raíz):</p>
              <ul>{paths.project.map((path) => <li key={path}><code>{path}</code></li>)}</ul>
            </section>

            <details className={styles.details}>
              <summary>Tu idea</summary>
              <div>
                <label className={styles.srOnly} htmlFor="skill-idea">Idea de la skill</label>
                <textarea id="skill-idea" className={styles.textarea} rows={4} maxLength={SKILL_IDEA_MAX} value={idea} onChange={(event) => setIdea(event.target.value)} disabled={disabled} />
                <div className={styles.actions}>
                  <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => void analyze()} disabled={disabled}>
                    {busy === "analyze" ? "Analizando…" : "Analizar de nuevo"}
                  </button>
                  <span className={styles.hint}>Lo que escribiste u omitiste no se reemplaza.</span>
                </div>
              </div>
            </details>
          </div>
        </section>
      </div>
    </main>
  );
}
