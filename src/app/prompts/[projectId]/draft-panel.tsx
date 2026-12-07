"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PromptAnalysisSection } from "@/domain/prompt-analysis";
import type { ResponseLengthSetting, SectionDecision } from "@/domain/prompt-draft";
import {
  generateDraftAction,
  previewDraftAction,
  saveDraftDecisionAction,
  saveDraftSettingsAction,
} from "../draft-actions";
import styles from "../prompts.module.css";

export interface DraftPanelView {
  analysisId: string;
  sections: readonly PromptAnalysisSection[];
  decisions: SectionDecision[];
  settings: ResponseLengthSetting;
  stale: boolean;
  activeVersionNumber: number;
}
const labels = ["Rol", "Tarea", "Audiencia", "Contexto", "Tono", "Formato", "Ejemplos"];
const sectionStatusLabels = {
  complete: "Completa",
  missing: "Falta",
  unclear: "Necesita aclaración",
} as const;
const decisionStateLabels = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  answered: "Respondida",
  omitted: "Omitida",
} as const;
export function DraftPanel({
  projectId,
  workspace,
}: {
  projectId: string;
  workspace: DraftPanelView | null;
}) {
  if (!workspace)
    return (
      <section className={styles.card}>
        <h2>Borrador guiado</h2>
        <p>Primero analice el prompt para tomar decisiones.</p>
      </section>
    );
  return <DraftEditor key={workspace.analysisId} projectId={projectId} workspace={workspace} />;
}
function DraftEditor({ projectId, workspace }: { projectId: string; workspace: DraftPanelView }) {
  const router = useRouter();
  const [decisions, setDecisions] = useState(workspace.decisions);
  const [saved, setSaved] = useState(workspace.decisions);
  const [maxWords, setMaxWords] = useState(workspace.settings.maxWords?.toString() ?? "");
  const [exclude, setExclude] = useState(workspace.settings.excludeStructured);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<{ markdown: string; warning: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const [savedSettings, setSavedSettings] = useState(
    `${workspace.settings.maxWords ?? ""}:${workspace.settings.excludeStructured}`,
  );
  const dirtySettings = `${maxWords}:${exclude}` !== savedSettings;
  const dirty = JSON.stringify(decisions) !== JSON.stringify(saved);
  const decided = saved.filter((d) => d.state !== "pending").length;
  function edit(index: number, update: Partial<SectionDecision>) {
    setDecisions((old) => old.map((d, i) => (i === index ? { ...d, ...update } : d)));
    setPreview(null);
  }
  function save(index: number, state: SectionDecision["state"]) {
    const decision = { ...decisions[index]!, state };
    edit(index, { state });
    startTransition(async () => {
      const result = await saveDraftDecisionAction({ projectId, analysisId: workspace.analysisId, decision });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setSaved((old) => old.map((d, i) => (i === index ? decision : d)));
      setMessage("Decisión guardada.");
    });
  }
  function saveSettings() {
    const value = maxWords.trim() === "" ? null : Number(maxWords);
    startTransition(async () => {
      const result = await saveDraftSettingsAction({
        projectId,
        analysisId: workspace.analysisId,
        settings: { maxWords: value, excludeStructured: exclude },
      });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setSavedSettings(`${maxWords}:${exclude}`);
      setPreview(null);
      setMessage("Extensión guardada.");
    });
  }
  function showPreview() {
    startTransition(async () => {
      const result = await previewDraftAction({ projectId, analysisId: workspace.analysisId });
      if (result.ok) {
        setPreview(result.data);
        setMessage("");
      } else setMessage(result.message);
    });
  }
  function generate() {
    if (!preview) return;
    startTransition(async () => {
      const result = await generateDraftAction({
        projectId,
        expectedActiveVersionNumber: workspace.activeVersionNumber,
        expectedMarkdown: preview.markdown,
      });
      if (result.ok) {
        setPreview(null);
        setMessage(`Versión v${result.data} guardada.`);
        router.refresh();
      } else setMessage(result.message);
    });
  }
  return (
    <section className={styles.card} aria-labelledby="draft-title">
      <h2 id="draft-title">Borrador guiado</h2>
      {workspace.stale && (
        <p role="alert">El análisis está desactualizado. Analice la versión activa para generar.</p>
      )}
      <p>{decided} de 7 decididas</p>
      {workspace.sections.map((section, i) => {
        const d = decisions[i]!;
        return (
          <fieldset key={section.key} disabled={pending}>
            <legend>
              {labels[i]} · {sectionStatusLabels[section.status]} · {decisionStateLabels[saved[i]!.state]}
            </legend>
            {section.text && <p>{section.text}</p>}
            {section.question && <p>{section.question}</p>}
            {section.options.map((option) => (
              <label key={option}>
                <input
                  type="checkbox"
                  checked={d.selectedOptions.includes(option)}
                  onChange={(e) =>
                    edit(i, {
                      selectedOptions: e.target.checked
                        ? [...d.selectedOptions, option]
                        : d.selectedOptions.filter((o) => o !== option),
                    })
                  }
                />{" "}
                {option}
              </label>
            ))}
            <label>
              {section.status === "complete" ? "Editar texto" : "Respuesta propia"}
              <textarea
                value={section.status === "complete" ? (d.editedText ?? "") : (d.customText ?? "")}
                onChange={(e) =>
                  edit(
                    i,
                    section.status === "complete"
                      ? { editedText: e.target.value }
                      : { customText: e.target.value },
                  )
                }
              />
            </label>
            {section.status === "complete" && (
              <button type="button" onClick={() => save(i, "confirmed")}>
                Confirmar
              </button>
            )}
            <button type="button" onClick={() => save(i, "answered")}>
              Guardar respuesta
            </button>
            <button type="button" onClick={() => save(i, "omitted")}>
              Omitir
            </button>
            <button type="button" onClick={() => save(i, "pending")}>
              Deshacer decisión
            </button>
          </fieldset>
        );
      })}
      <label>
        Extensión máxima en palabras{" "}
        <input
          type="number"
          value={maxWords}
          onChange={(e) => {
            setMaxWords(e.target.value);
            setPreview(null);
          }}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={exclude}
          onChange={(e) => {
            setExclude(e.target.checked);
            setPreview(null);
          }}
        />{" "}
        Excluir código, JSON y tablas
      </label>
      <p>Los modelos cumplen los límites de palabras de forma aproximada.</p>
      <button type="button" disabled={pending} onClick={saveSettings}>
        Guardar extensión
      </button>
      {message && <p role="status">{message}</p>}
      <button
        type="button"
        disabled={pending || workspace.stale || decided !== 7 || dirty || dirtySettings}
        onClick={showPreview}
      >
        Generar borrador
      </button>
      {preview && (
        <div>
          <h3>Vista previa</h3>
          <pre className={styles.readonlyText}>{preview.markdown}</pre>
          {preview.warning && (
            <p>
              El borrador supera los 12.000 caracteres; los prompts largos pueden diluir las instrucciones.
            </p>
          )}
          <button
            type="button"
            disabled={pending || workspace.stale || dirty || dirtySettings}
            onClick={generate}
          >
            Confirmar y guardar versión
          </button>
        </div>
      )}
    </section>
  );
}
