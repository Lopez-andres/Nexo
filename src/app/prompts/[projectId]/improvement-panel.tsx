"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { improvePromptAction } from "../improvement-actions";
import type { PromptFinding, PromptProposal, PromptTechnique, PromptVariant } from "@/domain/prompt-improvement";
import styles from "../prompts.module.css";

interface Props { readonly projectId: string; readonly activeVersionNumber: number; readonly hasUnsavedChanges: boolean }
type ResponseData = { readonly sourceVersionNumber: number; readonly data: unknown };

export function ImprovementPanel({ projectId, activeVersionNumber, hasUnsavedChanges }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [findings, setFindings] = useState<PromptFinding[] | null>(null);
  const [techniques, setTechniques] = useState<PromptTechnique[] | null>(null);
  const [selectedTechniqueIds, setSelectedTechniqueIds] = useState<string[]>([]);
  const [variants, setVariants] = useState<PromptVariant[] | null>(null);
  const [variantId, setVariantId] = useState("");
  const [proposal, setProposal] = useState<PromptProposal | null>(null);
  const [sourceVersionNumber, setSourceVersionNumber] = useState<number | null>(null);
  const [variantCount, setVariantCount] = useState(3);
  const [adjustment, setAdjustment] = useState("");

  async function execute(action: "diagnose" | "recommend" | "apply" | "variants" | "adjust" | "confirm", extra: Record<string, unknown> = {}) {
    setBusy(true);
    setMessage("");
    try {
      const result = await improvePromptAction({ projectId, action, ...extra });
      if (!result.ok) { setMessage(result.message); return null; }
      return result.data as ResponseData;
    } catch {
      setMessage("No se pudo completar la operación. Tu texto sigue disponible; inténtalo de nuevo.");
      return null;
    } finally { setBusy(false); }
  }

  async function diagnose() {
    const result = await execute("diagnose");
    if (result) { setFindings(result.data as PromptFinding[]); setSourceVersionNumber(result.sourceVersionNumber); }
  }
  async function recommend() {
    const result = await execute("recommend");
    if (result) { setTechniques(result.data as PromptTechnique[]); setSelectedTechniqueIds([]); setSourceVersionNumber(result.sourceVersionNumber); }
  }
  async function applyTechniques() {
    const selected = (techniques ?? []).filter((item) => selectedTechniqueIds.includes(item.id));
    const result = await execute("apply", { techniques: selected });
    if (result) { setProposal(result.data as PromptProposal); setSourceVersionNumber(result.sourceVersionNumber); }
  }
  async function generateVariants() {
    const result = await execute("variants", { count: variantCount });
    if (result) { setVariants(result.data as PromptVariant[]); setVariantId(""); setProposal(null); setSourceVersionNumber(result.sourceVersionNumber); }
  }
  function previewVariant() {
    const chosen = variants?.find((item) => item.id === variantId);
    if (chosen) setProposal({ content: chosen.content, changeSummary: `Variante: ${chosen.approach}` });
  }
  async function adjustPrompt() {
    const result = await execute("adjust", { instruction: adjustment });
    if (result) { setProposal(result.data as PromptProposal); setSourceVersionNumber(result.sourceVersionNumber); }
  }
  async function confirm() {
    if (!proposal || sourceVersionNumber === null) return;
    const result = await execute("confirm", { expectedVersionNumber: sourceVersionNumber, content: proposal.content });
    if (result) {
      const saved = result as unknown as { versionNumber: number };
      setMessage(`Versión v${saved.versionNumber} confirmada.`);
      clearResults();
      router.refresh();
    }
  }
  function clearResults() {
    setFindings(null); setTechniques(null); setSelectedTechniqueIds([]); setVariants(null); setVariantId("");
    setProposal(null); setSourceVersionNumber(null); setAdjustment("");
  }

  const stale = sourceVersionNumber !== null && sourceVersionNumber !== activeVersionNumber;

  return (
    <section className={styles.card} aria-labelledby="improvement-title">
      <div className={styles.cardHeader}><h2 id="improvement-title">Mejorar con IA</h2></div>
      <p className={styles.hint}>Cada solicitud usa la versión guardada activa. Los resultados solo se guardan cuando confirmas una propuesta.</p>
      {hasUnsavedChanges && <p className={styles.notice} role="status">Guarda primero los cambios del editor para usar esa versión en una mejora.</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={() => void diagnose()} disabled={busy || hasUnsavedChanges}>Diagnosticar</button>
        <button type="button" className={styles.secondary} onClick={() => void recommend()} disabled={busy || hasUnsavedChanges}>Recomendar técnicas</button>
      </div>

      {findings && <div className={styles.improvementResults} aria-live="polite">
        <h3>Diagnóstico · v{sourceVersionNumber}</h3>
        {findings.length === 0 ? <p>No se encontraron hallazgos.</p> : <ul className={styles.sections}>
          {findings.map((finding, index) => <li key={`${finding.severity}-${index}`}>
            <strong>Severidad: {finding.severity === "high" ? "alta" : finding.severity === "medium" ? "media" : "baja"}</strong>
            <blockquote>{finding.evidence}</blockquote><p><strong>Hallazgo:</strong> {finding.issue}</p><p><strong>Sugerencia:</strong> {finding.suggestion}</p>
          </li>)}
        </ul>}
      </div>}

      {techniques && <div className={styles.improvementResults}>
        <h3>Técnicas recomendadas · v{sourceVersionNumber}</h3>
        {techniques.length === 0 ? <p>No se recomendaron técnicas.</p> : <fieldset className={styles.improvementOptions}>
          <legend>Selecciona una o más; se aplicarán juntas en una propuesta.</legend>
          {techniques.map((technique) => <label key={technique.id}>
            <input type="checkbox" checked={selectedTechniqueIds.includes(technique.id)} onChange={(event) => setSelectedTechniqueIds((current) => event.target.checked ? [...current, technique.id] : current.filter((id) => id !== technique.id))} />
            <span><strong>{technique.name}</strong><br />{technique.purpose}</span>
          </label>)}
        </fieldset>}
        {techniques.length > 0 && <button type="button" className={styles.primary} onClick={() => void applyTechniques()} disabled={busy || !selectedTechniqueIds.length || sourceVersionNumber !== activeVersionNumber}>Aplicar técnicas seleccionadas</button>}
      </div>}

      <div className={styles.improvementControl}>
        <label htmlFor="variant-count">Número de variantes</label>
        <select id="variant-count" value={variantCount} onChange={(event) => setVariantCount(Number(event.target.value))} disabled={busy || hasUnsavedChanges}>
          {[2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
        <button type="button" className={styles.secondary} onClick={() => void generateVariants()} disabled={busy || hasUnsavedChanges}>Generar variantes</button>
      </div>
      {variants && <div className={styles.improvementResults}>
        <h3>Variantes · v{sourceVersionNumber}</h3>
        <fieldset className={styles.improvementOptions}>
          <legend>Elige una para ver su propuesta.</legend>
          {variants.map((variant) => <label key={variant.id}>
            <input type="radio" name="prompt-variant" checked={variantId === variant.id} onChange={() => setVariantId(variant.id)} />
            <span><strong>{variant.approach}</strong></span>
          </label>)}
        </fieldset>
        <button type="button" className={styles.secondary} onClick={previewVariant} disabled={!variantId}>Vista previa de variante</button>
      </div>}

      <div className={styles.improvementControl}>
        <label htmlFor="free-adjustment">Ajuste libre</label>
        <textarea id="free-adjustment" rows={3} maxLength={2000} value={adjustment} onChange={(event) => setAdjustment(event.target.value)} placeholder="Describe el cambio que necesitas" disabled={busy || hasUnsavedChanges} />
        <button type="button" className={styles.secondary} onClick={() => void adjustPrompt()} disabled={busy || !adjustment.trim() || hasUnsavedChanges}>Proponer ajuste</button>
      </div>

      {proposal && <div className={styles.improvementResults}>
        <h3>Vista previa · v{sourceVersionNumber}</h3>
        <p>{proposal.changeSummary}</p>
        {stale && <p className={styles.errorBanner} role="alert">Esta propuesta parte de una versión anterior. Copia el texto antes de recargar para revisar la versión activa.</p>}
        <label htmlFor="improvement-proposal">Contenido propuesto</label>
        <textarea id="improvement-proposal" rows={12} value={proposal.content} onChange={(event) => setProposal({ ...proposal, content: event.target.value })} disabled={busy} />
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={() => void confirm()} disabled={busy || stale || !proposal.content.trim()}>Confirmar como nueva versión</button>
          <button type="button" className={styles.secondary} onClick={() => setProposal(null)} disabled={busy}>Descartar propuesta</button>
        </div>
      </div>}
      {message && <p className={message.startsWith("Versión") ? styles.successBanner : styles.errorBanner} role={message.startsWith("Versión") ? "status" : "alert"}>{message}</p>}
      {busy && <p className={styles.hint} role="status">Procesando solicitud…</p>}
      {(findings || techniques || variants || proposal) && <button type="button" className={styles.secondary} onClick={clearResults} disabled={busy}>Descartar resultados temporales</button>}
    </section>
  );
}
