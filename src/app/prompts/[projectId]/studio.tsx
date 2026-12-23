"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { PromptSectionKey } from "@/domain/prompt-analysis";
import { DRAFT_WARNING_LENGTH, type ResponseLengthSetting, type SectionDecision } from "@/domain/prompt-draft";
import type { PromptProposal } from "@/domain/prompt-improvement";

import { useAppStatus } from "../../_components/app-shell";
import styles from "../../_components/studio.module.css";
import { saveVersionAction } from "../actions";
import { analyzePromptAction } from "../analysis-actions";
import { ANALYSIS_MESSAGES } from "../analysis-handlers";
import { previewDraftAction, saveDraftDecisionAction, saveDraftSettingsAction } from "../draft-actions";
import { createMarkdownDownload, findDataMarkers } from "../export";
import { SAVE_FAILURE_MESSAGE, validateVersionContent } from "../handlers";
import { improvePromptAction } from "../improvement-actions";
import { ResultSheet, type PendingResult, type VersionView } from "./result-sheet";
import { SectionsPane, type AnalysisView, type LengthSettingsView } from "./sections-pane";
import type { Busy, Msg } from "./studio-parts";

export type { AnalysisView, VersionView };

export interface DraftView {
  readonly analysisId: string;
  readonly decisions: readonly SectionDecision[];
  readonly settings: ResponseLengthSetting;
  readonly stale: boolean;
  readonly activeVersionNumber: number;
}

interface Props {
  readonly projectId: string;
  readonly projectName: string;
  readonly baseText: string;
  /** Historial ascendente; la última es la versión activa. */
  readonly versions: readonly VersionView[];
  readonly analysis: AnalysisView | null;
  readonly draft: DraftView | null;
  /** Viene de la entrada: analizar al abrir si todavía no hay análisis. */
  readonly autoAnalyze: boolean;
}


/**
 * Lo que la persona tenía abierto en cada proyecto. Vive en memoria mientras
 * la pestaña esté abierta: ir a Skills y volver no pierde el paso ni lo escrito.
 */
interface StudioMemory {
  decisions: SectionDecision[];
  collectOrder: PromptSectionKey[];
  collecting: boolean;
  activeKey: PromptSectionKey;
}
const studioMemory = new Map<string, StudioMemory>();

/** Lo escrito en la hoja es del proyecto: un análisis nuevo reinicia el panel, no la hoja. */
interface SheetMemory {
  adjustment: string;
  editing: string | null;
  pending: PendingResult | null;
}
const sheetMemory = new Map<string, SheetMemory>();

const UNSAVED_EDIT: Msg = { kind: "warn", text: "Tienes una edición a mano sin guardar en la hoja. Cancélala para escribir el prompt con tus respuestas. Si la guardas, será una versión nueva y habrá que analizarla de nuevo." };
const UNSAVED_PROPOSAL: Msg = { kind: "warn", text: "Tienes una propuesta sin guardar en la hoja. Descártala para escribir el prompt con tus respuestas. Si la confirmas, será una versión nueva y habrá que analizarla de nuevo." };

const GENERIC_FAILURE = "No se pudo completar la acción. Lo que escribiste sigue en pantalla; inténtalo de nuevo.";
type Result<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly message: string };
type ImprovementData = { readonly sourceVersionNumber: number; readonly data: unknown };

function settingsView(settings: ResponseLengthSetting | undefined): LengthSettingsView {
  return { maxWords: settings?.maxWords?.toString() ?? "", exclude: settings?.excludeStructured ?? false };
}

/**
 * Estudio de un proyecto de prompt en una sola pantalla (SPEC-UI-001): franja
 * de secciones, herramientas a la izquierda y hoja del resultado a la derecha.
 */
export function PromptStudio({ projectId, projectName, baseText, versions, analysis, draft, autoAnalyze }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const setStatus = useAppStatus();
  const active = versions.at(-1) ?? null;
  const activeNumber = active?.number ?? 0;
  const sections = analysis?.sections ?? [];

  const memoryKey = `${projectId}:${draft?.analysisId ?? "sin-analisis"}`;
  const [memory] = useState(() => studioMemory.get(memoryKey));
  const [sheet] = useState(() => sheetMemory.get(projectId));
  const [initialOrder] = useState<PromptSectionKey[]>(() => {
    if (memory) return memory.collectOrder;
    if (!draft || draft.stale) return [];
    return sections.filter((section, index) => section.status !== "complete" && draft.decisions[index]?.state === "pending").map((section) => section.key);
  });
  const [decisions, setDecisions] = useState<SectionDecision[]>(() => memory?.decisions ?? [...(draft?.decisions ?? [])]);
  // Copia síncrona: los pasos encadenados (confirmar varias y armar) leen lo último guardado.
  const decisionsRef = useRef<SectionDecision[]>(decisions);
  const [collectOrder, setCollectOrder] = useState<PromptSectionKey[]>(initialOrder);
  const [collecting, setCollecting] = useState(memory?.collecting ?? initialOrder.length > 0);
  const [activeKey, setActiveKey] = useState<PromptSectionKey>(memory?.activeKey ?? initialOrder[0] ?? "role");
  const [settings, setSettings] = useState<LengthSettingsView>(() => settingsView(draft?.settings));
  const [savedSettings, setSavedSettings] = useState<LengthSettingsView>(() => settingsView(draft?.settings));

  const [busy, setBusy] = useState<Busy | null>(null);
  const [panelMsg, setPanelMsg] = useState<Msg | null>(null);
  const [sheetMsg, setSheetMsg] = useState<Msg | null>(null);
  const [pending, setPending] = useState<PendingResult | null>(sheet?.pending ?? null);
  const [editing, setEditing] = useState<string | null>(sheet?.editing ?? null);
  const [editError, setEditError] = useState<string | null>(null);
  const [viewNumber, setViewNumber] = useState<number | null>(null);
  const [adjustment, setAdjustment] = useState(sheet?.adjustment ?? "");

  const [pendingExport, setPendingExport] = useState<"copy" | "download" | null>(null);
  const [copying, setCopying] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const autoRan = useRef(false);

  const stale = draft?.stale ?? false;
  /** Trabajo de la hoja que se perdería al guardar otra versión. */
  const unsaved = pending ? UNSAVED_PROPOSAL : editing !== null && editing !== active?.content ? UNSAVED_EDIT : null;
  const allDecided = decisions.length > 0 && decisions.every((decision) => decision.state !== "pending");

  /** Ejecuta una acción de servidor con estado en la barra y aviso recuperable. */
  async function run<T>(kind: Busy, label: string, target: "panel" | "sheet", action: () => Promise<Result<T>>): Promise<{ ok: boolean; data?: T }> {
    setBusy(kind);
    setStatus({ kind: "busy", text: label });
    (target === "panel" ? setPanelMsg : setSheetMsg)(null);
    try {
      const result = await action();
      if (result.ok) {
        setStatus({ kind: "idle" });
        return { ok: true, data: result.data };
      }
      setStatus({ kind: "error", text: "Revisa el aviso" });
      (target === "panel" ? setPanelMsg : setSheetMsg)({ kind: "error", text: result.message });
      return { ok: false };
    } catch {
      setStatus({ kind: "error", text: "Revisa el aviso" });
      (target === "panel" ? setPanelMsg : setSheetMsg)({ kind: "error", text: GENERIC_FAILURE });
      return { ok: false };
    } finally {
      setBusy(null);
    }
  }

  async function analyze() {
    const result = await run<undefined>("analyze", `Analizando v${activeNumber}…`, "panel", async () => {
      const response = await analyzePromptAction({ projectId });
      return response.ok ? { ok: true, data: undefined } : { ok: false, message: response.message ?? ANALYSIS_MESSAGES.failure };
    });
    if (result.ok) router.refresh();
  }

  // Desde la entrada: el análisis empieza sin otro clic (NEXO-UI-002).
  useEffect(() => {
    if (!autoAnalyze || autoRan.current) return;
    autoRan.current = true;
    router.replace(pathname, { scroll: false });
    if (!analysis) void analyze();
    // Solo al montar.
  }, []);

  useEffect(() => {
    studioMemory.set(memoryKey, { decisions, collectOrder, collecting, activeKey });
  }, [memoryKey, decisions, collectOrder, collecting, activeKey]);

  useEffect(() => {
    sheetMemory.set(projectId, { adjustment, editing, pending });
  }, [projectId, adjustment, editing, pending]);

  // El aviso de trabajo sin guardar desaparece al resolverlo.
  useEffect(() => {
    if (!unsaved) setPanelMsg((current) => (current === UNSAVED_EDIT || current === UNSAVED_PROPOSAL ? null : current));
  }, [unsaved]);

  // El diálogo de [DATO] se abre y cierra con el estado.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (pendingExport && dialog && !dialog.open) dialog.showModal();
    if (!pendingExport && dialog?.open) dialog.close();
  }, [pendingExport]);

  function commitDecisions(next: SectionDecision[]) {
    decisionsRef.current = next;
    setDecisions(next);
  }

  function editDecision(key: PromptSectionKey, update: Partial<SectionDecision>) {
    commitDecisions(decisionsRef.current.map((decision) => (decision.sectionKey === key ? { ...decision, ...update } : decision)));
  }

  async function saveDecision(decision: SectionDecision): Promise<SectionDecision[] | null> {
    if (!draft) return null;
    const result = await run<void>("decision", "Guardando decisión…", "panel", () =>
      saveDraftDecisionAction({ projectId, analysisId: draft.analysisId, decision }),
    );
    if (!result.ok) return null;
    const next = decisionsRef.current.map((item) => (item.sectionKey === decision.sectionKey ? decision : item));
    commitDecisions(next);
    return next;
  }

  /**
   * «Terminar»: arma el borrador con las decisiones, la IA lo reescribe como un
   * prompt completo y se guarda como una sola versión nueva (SPEC-UI-001). Si
   * algo falla no se guarda nada y las decisiones se conservan; lo ya reescrito
   * queda en la hoja como propuesta. No empieza si borraría trabajo sin guardar.
   */
  async function saveDraftVersion() {
    if (!draft) return;
    if (unsaved) {
      setPanelMsg(unsaved);
      return;
    }
    const preview = await run("preview", "Ordenando tus respuestas…", "sheet", () => previewDraftAction({ projectId, analysisId: draft.analysisId }));
    if (!preview.ok || !preview.data) return;
    const markdown = preview.data.markdown;
    const rewritten = await run("rewrite", "Escribiendo tu prompt…", "sheet", async () => {
      const response = await improvePromptAction({ projectId, action: "rewrite", content: markdown });
      return response.ok ? { ok: true, data: response.data as { sourceVersionNumber: number; data: PromptProposal } } : response;
    });
    if (!rewritten.ok || !rewritten.data) return;
    const proposal = rewritten.data.data;
    const saved = await run("confirm", "Guardando versión…", "sheet", async () => {
      const response = await improvePromptAction({ projectId, action: "confirm", expectedVersionNumber: rewritten.data!.sourceVersionNumber, content: proposal.content });
      return response.ok ? { ok: true, data: response.data as { versionNumber: number } } : response;
    });
    if (!saved.ok || !saved.data) {
      propose(proposal, rewritten.data.sourceVersionNumber);
      return;
    }
    setEditing(null);
    setViewNumber(null);
    setPending(null);
    const tooLong = [...proposal.content].length > DRAFT_WARNING_LENGTH;
    const done = `Tu prompt quedó guardado como v${saved.data.versionNumber}. Qué cambió: ${proposal.changeSummary}`;
    setSheetMsg(tooLong
      ? { kind: "warn", text: `${done} Supera los 12.000 caracteres: los prompts largos pueden diluir las instrucciones.` }
      : { kind: "ok", text: done });
    setStatus({ kind: "idle", text: `v${saved.data.versionNumber} lista` });
    router.refresh();
  }

  async function finishCollect(current: SectionDecision[]) {
    // Antes de cerrar la recolección: la persona sigue en el mismo paso.
    if (unsaved) {
      setPanelMsg(unsaved);
      return;
    }
    let latest = current;
    for (const [index, section] of sections.entries()) {
      const decision = latest[index]!;
      if (section.status === "complete" && decision.state === "pending") {
        const saved = await saveDecision({ ...decision, state: decision.editedText?.trim() ? "answered" : "confirmed" });
        if (!saved) return;
        latest = saved;
      }
    }
    const missing = collectOrder.find((key) => latest.find((item) => item.sectionKey === key)?.state === "pending");
    if (missing) {
      setActiveKey(missing);
      return;
    }
    setCollecting(false);
    setActiveKey(sections[0]?.key ?? "role");
    await saveDraftVersion();
  }

  async function step(action: "next" | "skip") {
    const decision = decisionsRef.current.find((item) => item.sectionKey === activeKey);
    if (!decision) return;
    const chosen = decision.selectedOptions.length > 0 || Boolean(decision.customText?.trim());
    const next: SectionDecision = action === "skip" || !chosen
      ? { ...decision, state: "omitted", selectedOptions: [], customText: null, editedText: null }
      : { ...decision, state: "answered", customText: decision.customText?.trim() || null };
    const saved = await saveDecision(next);
    if (!saved) return;
    const position = collectOrder.indexOf(activeKey);
    if (position < collectOrder.length - 1) setActiveKey(collectOrder[position + 1]!);
    else await finishCollect(saved);
  }

  async function applySection(state: "confirmed" | "answered" | "omitted") {
    const decision = decisionsRef.current.find((item) => item.sectionKey === activeKey);
    if (!decision) return;
    const next: SectionDecision = state === "omitted"
      ? { ...decision, state, selectedOptions: [], customText: null, editedText: null }
      : state === "confirmed"
        ? { ...decision, state, selectedOptions: [], customText: null, editedText: null }
        : { ...decision, state, customText: decision.customText?.trim() || null, editedText: decision.editedText?.trim() || null };
    const saved = await saveDecision(next);
    if (saved?.every((item) => item.state !== "pending")) await saveDraftVersion();
  }

  async function saveSettings() {
    if (!draft) return;
    const maxWords = settings.maxWords.trim() === "" ? null : Number(settings.maxWords);
    const result = await run<void>("settings", "Guardando extensión…", "panel", () =>
      saveDraftSettingsAction({ projectId, analysisId: draft.analysisId, settings: { maxWords, excludeStructured: settings.exclude } }),
    );
    if (!result.ok) return;
    setSavedSettings(settings);
    if (allDecided) await saveDraftVersion();
  }

  function goToSection(key: PromptSectionKey) {
    setActiveKey(key);
    if (!collectOrder.includes(key)) setCollecting(false);
  }

  function resumeCollect() {
    const current = decisionsRef.current;
    const order = sections.filter((section, index) => section.status !== "complete" && current[index]?.state === "pending").map((section) => section.key);
    if (order.length === 0) {
      // Solo quedan secciones detectadas: se confirman y se arma el borrador.
      void finishCollect(current);
      return;
    }
    setCollectOrder(order);
    setCollecting(true);
    setActiveKey(order[0]!);
  }

  async function improve(kind: Busy, label: string, target: "panel" | "sheet", input: Parameters<typeof improvePromptAction>[0]) {
    return run<ImprovementData>(kind, label, target, async () => {
      const response = await improvePromptAction(input);
      return response.ok ? { ok: true, data: response.data as ImprovementData } : response;
    });
  }

  function propose(proposal: PromptProposal, sourceVersionNumber: number) {
    setEditing(null);
    setViewNumber(null);
    setPending({ content: proposal.content, summary: proposal.changeSummary, sourceVersionNumber });
  }

  async function savePending() {
    if (!pending) return;
    const result = await run("confirm", "Guardando versión…", "sheet", async () => {
      const response = await improvePromptAction({ projectId, action: "confirm", expectedVersionNumber: pending.sourceVersionNumber, content: pending.content });
      return response.ok ? { ok: true, data: response.data as { versionNumber: number } } : response;
    });
    if (result.ok && result.data) {
      setPending(null);
      setSheetMsg({ kind: "ok", text: `Versión v${result.data.versionNumber} confirmada. Ahora es la versión activa.` });
      router.refresh();
    }
  }

  async function saveEdit() {
    if (editing === null) return;
    const fieldError = validateVersionContent(editing).content ?? null;
    setEditError(fieldError);
    if (fieldError) return;
    setBusy("save");
    setStatus({ kind: "busy", text: "Guardando versión…" });
    setSheetMsg(null);
    try {
      const result = await saveVersionAction({ projectId, fromVersionNumber: active?.number ?? null, content: editing });
      if (result.ok) {
        setEditing(null);
        setStatus({ kind: "idle" });
        setSheetMsg({ kind: "ok", text: `Versión v${result.data.versionNumber} guardada. Ahora es la versión activa.` });
        router.refresh();
      } else if (result.kind === "validation") {
        setStatus({ kind: "idle" });
        setEditError(result.fieldErrors.content ?? null);
      } else {
        setStatus({ kind: "error", text: "Revisa el aviso" });
        setSheetMsg({ kind: "error", text: result.message });
      }
    } catch {
      setStatus({ kind: "error", text: "Revisa el aviso" });
      setSheetMsg({ kind: "error", text: SAVE_FAILURE_MESSAGE });
    } finally {
      setBusy(null);
    }
  }

  async function performExport(action: "copy" | "download") {
    setPendingExport(null);
    setSheetMsg(null);
    if (!active) return;
    if (action === "copy") {
      setCopying(true);
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Portapapeles no disponible");
        await navigator.clipboard.writeText(active.content);
        setSheetMsg({ kind: "ok", text: `Versión activa v${active.number} copiada.` });
      } catch {
        setSheetMsg({ kind: "error", text: `No se pudo copiar. Selecciona el texto de v${active.number} en la hoja y cópialo a mano.` });
      } finally {
        setCopying(false);
      }
      return;
    }
    try {
      const download = createMarkdownDownload(active.content, projectName, active.number);
      const url = URL.createObjectURL(download.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = download.filename;
      link.hidden = true;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSheetMsg({ kind: "ok", text: `Descarga de la versión activa v${active.number} iniciada.` });
    } catch {
      setSheetMsg({ kind: "error", text: "No se pudo iniciar la descarga. Inténtalo de nuevo." });
    }
  }

  function requestExport(action: "copy" | "download") {
    if (active && findDataMarkers(active.content).length > 0) {
      setPendingExport(action);
      return;
    }
    void performExport(action);
  }

  const settingsDirty = settings.maxWords !== savedSettings.maxWords || settings.exclude !== savedSettings.exclude;

  function pillState(index: number): { s: "filled" | "missing" | "skipped" | "idle"; label: string } {
    const section = sections[index];
    const decision = decisions[index];
    if (!section || !decision) return { s: "idle", label: "sin analizar" };
    if (decision.state === "omitted") return { s: "skipped", label: "omitida" };
    if (decision.state !== "pending") return { s: "filled", label: "lista" };
    return section.status === "complete" ? { s: "filled", label: "detectada" } : { s: "missing", label: "falta" };
  }

  const PILL_LABELS = ["Rol", "Tarea", "Audiencia", "Contexto", "Tono", "Formato", "Ejemplos"] as const;
  const PILL_KEYS: readonly PromptSectionKey[] = ["role", "task", "audience", "context", "tone", "format", "examples"];

  return (
    <main className={styles.studio}>
      <div className={styles.studioHead}>
        <h1>{projectName}</h1>
        <Link className={styles.link} href="/prompts">Empezar de nuevo</Link>
      </div>

      <ul className={styles.strip} aria-label="Secciones del prompt">
        {PILL_KEYS.map((key, index) => {
          const state = pillState(index);
          return (
            <li key={key}>
              <button
                type="button"
                className={styles.pill}
                data-s={state.s}
                aria-current={analysis && activeKey === key ? "true" : undefined}
                onClick={() => goToSection(key)}
                disabled={!analysis || busy !== null}
              >
                {state.s === "filled" && <span className={styles.pillMark} aria-hidden="true">✓</span>}
                {state.s === "missing" && <span className={styles.pillDot} aria-hidden="true" />}
                {state.s === "skipped" && <span className={styles.pillMark} aria-hidden="true">–</span>}
                {PILL_LABELS[index]}
                <span className={styles.srOnly}>: {state.label}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className={styles.work}>
        <div className={styles.left}>
          <section className={styles.panel} aria-label="Secciones" aria-busy={busy !== null}>
            <SectionsPane
              analysis={analysis}
              stale={stale}
              activeVersionNumber={activeNumber}
              decisions={decisions}
              collecting={collecting}
              collectOrder={collectOrder}
              activeKey={activeKey}
              busy={busy}
              message={panelMsg}
              settings={settings}
              settingsDirty={settingsDirty}
              onSettings={setSettings}
              onSaveSettings={() => void saveSettings()}
              onAnalyze={() => void analyze()}
              onEdit={editDecision}
              onBack={() => setActiveKey(collectOrder[Math.max(0, collectOrder.indexOf(activeKey) - 1)]!)}
              onStep={(action) => void step(action)}
              onApply={(state) => void applySection(state)}
              onResume={resumeCollect}
            />
          </section>
        </div>

        <ResultSheet
          versions={versions}
          viewNumber={viewNumber}
          onView={setViewNumber}
          pending={pending}
          onPendingContent={(content) => setPending((current) => (current ? { ...current, content } : current))}
          onSavePending={() => void savePending()}
          onDiscardPending={() => { setPending(null); setSheetMsg(null); }}
          editing={editing}
          editError={editError}
          editorRef={editorRef}
          onEditing={(content) => { setEditing(content); setEditError(null); }}
          onSaveEdit={() => void saveEdit()}
          busy={busy}
          message={sheetMsg}
          baseText={baseText}
          onHeading={goToSection}
          copying={copying}
          onExport={requestExport}
          adjustment={adjustment}
          onAdjustment={setAdjustment}
          onAdjust={async () => {
            const result = await improve("adjust", "Escribiendo el ajuste…", "sheet", { projectId, action: "adjust", instruction: adjustment });
            if (result.ok && result.data) { propose(result.data.data as PromptProposal, result.data.sourceVersionNumber); setAdjustment(""); }
          }}
        />
      </div>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="export-warning-title"
        aria-describedby="export-warning-description"
        onCancel={(event) => { event.preventDefault(); setPendingExport(null); }}
        onClose={() => setPendingExport(null)}
      >
        <h2 id="export-warning-title">Quedan datos por completar</h2>
        <p id="export-warning-description">
          La versión activa contiene {active ? findDataMarkers(active.content).length : 0} marcador(es) [DATO: …]. Puedes completarlos y guardar una versión nueva, o continuar con la salida incompleta.
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.btn} ${styles.ghost}`}
            onClick={() => {
              setPendingExport(null);
              setEditing(active?.content ?? "");
              setSheetMsg({ kind: "warn", text: "Completa los [DATO: …] y guarda una versión nueva antes de copiar o descargar." });
              window.setTimeout(() => editorRef.current?.focus(), 0);
            }}
          >
            Ir a completar
          </button>
          <button type="button" className={styles.btn} onClick={() => void performExport(pendingExport ?? "copy")}>
            {pendingExport === "download" ? "Descargar incompleta" : "Copiar incompleta"}
          </button>
          <button type="button" className={`${styles.btn} ${styles.ghost}`} onClick={() => setPendingExport(null)}>Cancelar</button>
        </div>
      </dialog>
    </main>
  );
}
