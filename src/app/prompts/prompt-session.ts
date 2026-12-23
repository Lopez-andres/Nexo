import { PROMPT_SECTION_KEYS, type PromptSectionKey } from "@/domain/prompt-analysis";
import {
  DRAFT_WARNING_LENGTH, pendingDecision, sectionChangeInstruction, validateResponseLengthSetting, validateSectionDecision,
  type ResponseLengthSetting, type SectionDecision,
} from "@/domain/prompt-draft";
import type { PromptProposal } from "@/domain/prompt-improvement";
import { MAX_PROMPT_TEXT_LENGTH, type PromptTextSource } from "@/domain/prompt-text";

import type { AnalyzeResult } from "./analysis-handlers";
import type { AnalysisView, SectionView } from "./analysis-view";
import type { DraftResult } from "./draft-handlers";
import { EMPTY_TEXT_MESSAGE, SAVE_FAILURE_MESSAGE, TOO_LONG_MESSAGE, type SavedText, type SaveResult } from "./handlers";
import { SECTION_LABELS } from "./section-labels";

/**
 * Trabajo abierto de un prompt (SPEC-PROMPT-006 y SPEC-UI-002): el texto de la
 * hoja, su guardado automático, las respuestas y la llamada a la IA en curso.
 *
 * Vive fuera de los componentes para que ir a Skills y volver no pierda nada:
 * la llamada sigue y su resultado se aplica aunque la pantalla no esté montada.
 */

export const AUTOSAVE_DELAY_MS = 1000;

export type SaveState = "saved" | "pending" | "saving" | "error" | "empty" | "conflict";
export type PromptOperation = "analyze" | "write" | "adjust";
export interface Message { readonly kind: "error" | "warn" | "ok"; readonly text: string }
/** Límite de extensión tal como se escribe en el campo. */
export interface LengthFields { readonly maxWords: string; readonly exclude: boolean }

export interface PromptSessionData {
  readonly projectId: string;
  readonly title: string;
  readonly text: SavedText;
  readonly analysis: AnalysisView | null;
  readonly decisions: readonly SectionDecision[];
  readonly settings: ResponseLengthSetting | null;
}

interface Undo {
  readonly text: string;
  readonly finished: boolean;
  /** Respuesta que tenía la sección cambiada, si el cambio vino de una sección. */
  readonly decision?: SectionDecision;
}

export interface PromptSessionState {
  readonly title: string;
  readonly text: string;
  /** Revisión del último texto guardado. */
  readonly revision: number;
  readonly saveState: SaveState;
  readonly saveError: string | null;
  /** Lo que guardó otra pestaña mientras había cambios aquí. */
  readonly remote: SavedText | null;
  readonly analysis: AnalysisView | null;
  readonly decisions: readonly SectionDecision[];
  readonly savedDecisions: readonly SectionDecision[];
  readonly length: LengthFields;
  readonly savedLength: LengthFields;
  readonly activeKey: PromptSectionKey;
  readonly lastResolved: PromptSectionKey | null;
  /** La IA ya escribió el prompt con las respuestas de este análisis. */
  readonly finished: boolean;
  readonly undo: Undo | null;
  readonly changeSummary: string | null;
  readonly adjustment: string;
  readonly operation: { readonly kind: PromptOperation; readonly startedAt: number } | null;
  /** Guardando una respuesta: evita que un doble clic salte dos pasos. */
  readonly stepping: boolean;
  readonly panelMessage: Message | null;
  readonly sheetMessage: Message | null;
}

type ImproveResult = { readonly ok: true; readonly data: PromptProposal } | { readonly ok: false; readonly message: string };

export interface PromptSessionServices {
  saveText(input: { projectId: string; content: string; source: PromptTextSource; expectedRevision: number }): Promise<SaveResult>;
  analyze(projectId: string): Promise<AnalyzeResult>;
  saveDecision(projectId: string, analysisId: string, decision: SectionDecision): Promise<DraftResult<void>>;
  saveSettings(projectId: string, analysisId: string, settings: ResponseLengthSetting): Promise<DraftResult<void>>;
  preview(projectId: string, analysisId: string): Promise<DraftResult<{ markdown: string; warning: boolean }>>;
  rewrite(projectId: string, draft: string): Promise<ImproveResult>;
  adjust(projectId: string, instruction: string): Promise<ImproveResult>;
  /** Anuncia el inicio de una llamada a la IA; devuelve cómo anunciar su final. */
  track(kind: PromptOperation): (outcome: "ok" | "error") => void;
  now(): number;
}

const GENERIC_FAILURE = "No se pudo completar la acción. Lo que escribiste sigue en pantalla; inténtalo de nuevo.";
const CONFLICT_FIRST = "Este prompt cambió en otra pestaña. Elige en la hoja con qué texto seguir antes de continuar.";
const LONG_TEXT = "El prompt supera los 12.000 caracteres: los textos largos pueden diluir las instrucciones.";

const lengthFields = (settings: ResponseLengthSetting | null): LengthFields => ({
  maxWords: settings?.maxWords?.toString() ?? "",
  exclude: settings?.excludeStructured ?? true,
});
const parseLength = (length: LengthFields): ResponseLengthSetting => ({
  maxWords: length.maxWords.trim() ? Number(length.maxWords) : null,
  excludeStructured: length.exclude,
});
const sameLength = (a: LengthFields, b: LengthFields) => a.maxWords.trim() === b.maxWords.trim() && a.exclude === b.exclude;
const clean = (value: string | null) => value?.trim() || null;
const isFinished = (text: SavedText, analysis: AnalysisView | null) =>
  text.source === "guided" && analysis !== null && text.revision > analysis.sourceRevision;

/** Lo que falta preguntar: secciones que el prompt no define y nadie ha resuelto. */
export function pendingSections(state: Pick<PromptSessionState, "analysis" | "savedDecisions">): PromptSectionKey[] {
  if (!state.analysis) return [];
  return state.analysis.sections
    .filter((section, index) => section.status !== "complete" && state.savedDecisions[index]?.state === "pending")
    .map((section) => section.key);
}

/** Siguiente sección por preguntar después de `key`, dando la vuelta; `null` si no queda otra. */
export function nextPending(state: Pick<PromptSessionState, "analysis" | "savedDecisions">, key: PromptSectionKey): PromptSectionKey | null {
  const pending = pendingSections(state).filter((item) => item !== key);
  const position = PROMPT_SECTION_KEYS.indexOf(key);
  return pending.find((item) => PROMPT_SECTION_KEYS.indexOf(item) > position) ?? pending[0] ?? null;
}

/** Sección anterior que también hubo que preguntar. */
export function previousAsked(state: Pick<PromptSessionState, "analysis">, key: PromptSectionKey): PromptSectionKey | null {
  const position = PROMPT_SECTION_KEYS.indexOf(key);
  return state.analysis?.sections.slice(0, position).findLast((section) => section.status !== "complete")?.key ?? null;
}

/** La decisión que resulta de avanzar con lo elegido: sin nada elegido, la sección se omite. */
export function resolveDecision(section: SectionView, decision: SectionDecision): SectionDecision {
  const customText = clean(decision.customText);
  const editedText = clean(decision.editedText);
  if (section.status === "complete" && !editedText && !customText && decision.selectedOptions.length === 0) {
    return { ...pendingDecision(section.key), state: "confirmed" };
  }
  const answered = decision.selectedOptions.length > 0 || customText || (section.status === "complete" && editedText);
  return answered ? { ...decision, state: "answered", customText, editedText } : omitted(section.key);
}

const sameDecision = (a: SectionDecision, b: SectionDecision) => JSON.stringify(a) === JSON.stringify(b);
/** Lo elegido en pantalla difiere de lo guardado (su estado solo cambia al guardar). */
const isEdited = (decision: SectionDecision, saved: SectionDecision) => decision !== saved && !sameDecision(decision, saved);
const omitted = (key: PromptSectionKey): SectionDecision => ({ ...pendingDecision(key), state: "omitted" });

/** Hay algo distinto de lo ya aplicado en la sección abierta. */
export function hasSectionChange(state: PromptSessionState): boolean {
  const index = PROMPT_SECTION_KEYS.indexOf(state.activeKey);
  const section = state.analysis?.sections[index];
  const decision = state.decisions[index];
  const saved = state.savedDecisions[index];
  if (!section || !decision || !saved) return false;
  if (state.activeKey === "format" && !sameLength(state.length, state.savedLength)) return true;
  return isEdited(decision, saved) && !sameDecision(resolveDecision(section, decision), saved);
}

/** El texto cambió después del análisis y la IA todavía no ha escrito con sus respuestas. */
export function isAnalysisStale(state: PromptSessionState): boolean {
  return state.analysis !== null && !state.finished && state.revision > state.analysis.sourceRevision;
}

export class PromptSession {
  private state: PromptSessionState;
  private savedText: string;
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private saving: Promise<boolean> | null = null;

  readonly projectId: string;

  constructor(data: PromptSessionData, private readonly services: PromptSessionServices) {
    this.projectId = data.projectId;
    this.savedText = data.text.content;
    this.state = {
      title: data.title,
      text: data.text.content,
      revision: data.text.revision,
      saveState: "saved",
      saveError: null,
      remote: null,
      ...this.analysisState(data),
      finished: isFinished(data.text, data.analysis),
      undo: null,
      changeSummary: null,
      adjustment: "",
      operation: null,
      stepping: false,
      panelMessage: null,
      sheetMessage: null,
    };
  }

  getState = (): PromptSessionState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Hay texto en pantalla que la base todavía no tiene. */
  hasUnsavedText(): boolean {
    return this.state.text !== this.savedText;
  }

  /** Toma lo que trae el servidor solo si es más nuevo y aquí no hay nada en curso. */
  hydrate(data: PromptSessionData): void {
    if (this.state.operation || this.state.stepping || this.saving) return;
    const patch: Partial<PromptSessionState> = {};
    const newerText = data.text.revision > this.state.revision && !this.hasUnsavedText();
    const newerAnalysis = data.analysis !== null
      && data.analysis.id !== this.state.analysis?.id
      && data.analysis.createdAt > (this.state.analysis?.createdAt ?? 0);
    if (!newerText && !newerAnalysis) return;
    if (newerText) {
      this.savedText = data.text.content;
      Object.assign(patch, { text: data.text.content, revision: data.text.revision, undo: null, changeSummary: null });
    }
    if (newerAnalysis) Object.assign(patch, this.analysisState(data), { title: data.title });
    this.set({ ...patch, finished: isFinished(data.text, data.analysis) });
  }

  // ---------- Texto y guardado ----------

  edit(text: string): void {
    if (this.isWriting() || text === this.state.text) return;
    this.set({ text });
    this.scheduleSave();
  }

  /** Guarda ya lo pendiente. `true` si la base tiene exactamente lo que se ve. */
  flush(): Promise<boolean> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.saving ??= this.saveUntilClean().finally(() => { this.saving = null; });
    return this.saving;
  }

  resolveConflict(choice: "load" | "keep"): Promise<boolean> {
    const { remote } = this.state;
    if (!remote) return Promise.resolve(true);
    this.savedText = remote.content;
    if (choice === "load") {
      this.set({
        text: remote.content, revision: remote.revision, saveState: "saved", saveError: null, remote: null, undo: null, changeSummary: null,
        finished: isFinished(remote, this.state.analysis),
      });
      return Promise.resolve(true);
    }
    this.set({ revision: remote.revision, saveState: "pending", remote: null });
    return this.flush();
  }

  /** Salir del prompt: se guarda lo pendiente y ya no se puede deshacer. */
  leave(): void {
    this.set({ undo: null });
    void this.flush();
  }

  private scheduleSave(): void {
    if (this.state.saveState === "conflict") return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!this.hasUnsavedText()) {
      this.set({ saveState: "saved", saveError: null });
      return;
    }
    this.set({ saveState: "pending", saveError: null });
    this.timer = setTimeout(() => void this.flush(), AUTOSAVE_DELAY_MS);
  }

  private async saveUntilClean(): Promise<boolean> {
    for (;;) {
      const { text, finished, saveState } = this.state;
      if (saveState === "conflict") return false;
      if (text === this.savedText) {
        this.set({ saveState: "saved", saveError: null });
        return true;
      }
      if (!text.trim()) return this.failSave("empty", EMPTY_TEXT_MESSAGE);
      if (text.length > MAX_PROMPT_TEXT_LENGTH) return this.failSave("error", TOO_LONG_MESSAGE);
      this.set({ saveState: "saving", saveError: null });
      let result: SaveResult;
      try {
        result = await this.services.saveText({
          projectId: this.projectId, content: text, source: finished ? "guided" : "manual", expectedRevision: this.state.revision,
        });
      } catch {
        return this.failSave("error", SAVE_FAILURE_MESSAGE);
      }
      if (result.ok) {
        this.savedText = text;
        this.set({ revision: result.data.revision });
      } else if (result.kind === "conflict") {
        if (result.current.content === this.state.text) {
          // La otra pestaña guardó lo mismo: no hay nada que elegir.
          this.savedText = result.current.content;
          this.set({ revision: result.current.revision });
          continue;
        }
        this.set({ saveState: "conflict", saveError: null, remote: result.current });
        return false;
      } else return this.failSave(result.kind === "validation" && !text.trim() ? "empty" : "error", result.message);
    }
  }

  private failSave(saveState: "empty" | "error", saveError: string): false {
    this.set({ saveState, saveError });
    return false;
  }

  // ---------- Secciones ----------

  goTo(key: PromptSectionKey): void {
    this.set({ activeKey: key, panelMessage: null });
  }

  editDecision(update: Partial<Pick<SectionDecision, "selectedOptions" | "customText" | "editedText">>): void {
    if (this.isBusy()) return;
    const { activeKey } = this.state;
    this.set({ decisions: this.state.decisions.map((item) => (item.sectionKey === activeKey ? { ...item, ...update } : item)) });
  }

  editLength(length: LengthFields): void {
    if (!this.isBusy()) this.set({ length });
  }

  /** «Siguiente», «Omitir» o «Terminar»: guarda la respuesta y avanza a lo que falta. */
  async step(action: "next" | "skip"): Promise<void> {
    if (this.isBusy() || !this.state.analysis) return;
    const { section, decision, saved } = this.current();
    // Pasar por una sección ya resuelta sin tocarla no la cambia: lo omitido sigue omitido.
    if (action === "skip" || saved.state === "pending" || isEdited(decision, saved)) {
      this.set({ stepping: true, panelMessage: null });
      const done = await this.saveDecision(action === "skip" ? omitted(section.key) : resolveDecision(section, decision));
      this.set({ stepping: false });
      if (!done) return;
    }
    const next = nextPending(this.state, section.key);
    if (next) this.set({ activeKey: next });
    else await this.write();
  }

  /** Aplica solo lo que cambió en la sección abierta sobre el prompt ya escrito (NEXO-PROMPT-607). */
  async applySection(action: "answer" | "omit"): Promise<void> {
    if (this.isBusy() || !this.state.analysis) return;
    const { section, decision, saved: previous } = this.current();
    const next = action === "omit" ? omitted(section.key) : resolveDecision(section, decision);
    const lengthChanged = section.key === "format" && !sameLength(this.state.length, this.state.savedLength);
    await this.run("adjust", "panel", async () => {
      validateSectionDecision(section, next);
      const settings = parseLength(this.state.length);
      if (lengthChanged) validateResponseLengthSetting(settings);
      const instruction = sectionChangeInstruction({
        label: SECTION_LABELS[section.key], section, decision: next, ...(lengthChanged ? { settings } : {}),
      });
      const result = await this.services.adjust(this.projectId, instruction);
      if (!result.ok) return result.message;
      if (await this.saveDecision(next) && lengthChanged) await this.saveLength();
      await this.applyProposal(result.data, this.state.finished, previous);
      return null;
    });
  }

  private current(): { section: SectionView; decision: SectionDecision; saved: SectionDecision } {
    const index = PROMPT_SECTION_KEYS.indexOf(this.state.activeKey);
    return { section: this.state.analysis!.sections[index]!, decision: this.state.decisions[index]!, saved: this.state.savedDecisions[index]! };
  }

  private async saveDecision(decision: SectionDecision): Promise<boolean> {
    const analysisId = this.state.analysis!.id;
    const result = await this.attempt(() => this.services.saveDecision(this.projectId, analysisId, decision));
    if (!result.ok) {
      this.set({ panelMessage: { kind: "error", text: result.message } });
      return false;
    }
    const replace = (items: readonly SectionDecision[]) => items.map((item) => (item.sectionKey === decision.sectionKey ? decision : item));
    this.set({ decisions: replace(this.state.decisions), savedDecisions: replace(this.state.savedDecisions), lastResolved: decision.sectionKey });
    return true;
  }

  private async saveLength(): Promise<boolean> {
    const { length } = this.state;
    const result = await this.attempt(() => this.services.saveSettings(this.projectId, this.state.analysis!.id, parseLength(length)));
    if (!result.ok) {
      this.set({ panelMessage: { kind: "error", text: result.message }, activeKey: "format" });
      return false;
    }
    this.set({ savedLength: length });
    return true;
  }

  // ---------- Llamadas a la IA ----------

  analyze(): Promise<void> {
    return this.run("analyze", "panel", async () => {
      const result = await this.services.analyze(this.projectId);
      if (!result.ok) return result.message;
      const { title, analysis } = result.data;
      this.set({
        title,
        ...this.analysisState({ analysis, decisions: analysis.sections.map((section) => pendingDecision(section.key)), settings: null }),
        finished: false, undo: null, changeSummary: null,
      });
      return null;
    });
  }

  /** «Terminar»: ordena las respuestas y la IA escribe el prompt completo en la hoja. */
  write(): Promise<void> {
    return this.run("write", "sheet", async () => {
      const analysis = this.state.analysis;
      if (!analysis) return GENERIC_FAILURE;
      for (const [index, section] of analysis.sections.entries()) {
        const decision = this.state.decisions[index]!;
        const saved = this.state.savedDecisions[index]!;
        if (saved.state !== "pending" && !isEdited(decision, saved)) continue;
        if (!await this.saveDecision(resolveDecision(section, decision))) return this.state.panelMessage?.text ?? GENERIC_FAILURE;
      }
      if (!sameLength(this.state.length, this.state.savedLength) && !await this.saveLength()) return this.state.panelMessage?.text ?? GENERIC_FAILURE;
      const preview = await this.services.preview(this.projectId, analysis.id);
      if (!preview.ok) return preview.message;
      const result = await this.services.rewrite(this.projectId, preview.data.markdown);
      if (!result.ok) return result.message;
      await this.applyProposal(result.data, true);
      return null;
    });
  }

  setAdjustment(adjustment: string): void {
    this.set({ adjustment });
  }

  /** «Ajuste libre»: el cambio reemplaza el texto y se puede deshacer. */
  adjust(): Promise<void> {
    const instruction = this.state.adjustment.trim();
    if (!instruction) return Promise.resolve();
    return this.run("adjust", "sheet", async () => {
      const result = await this.services.adjust(this.projectId, instruction);
      if (!result.ok) return result.message;
      this.set({ adjustment: "" });
      await this.applyProposal(result.data, this.state.finished);
      return null;
    });
  }

  /** Recupera el texto anterior al último cambio de la IA y lo guarda (NEXO-PROMPT-603). */
  async undoLastChange(): Promise<void> {
    const { undo } = this.state;
    if (!undo || this.isBusy()) return;
    this.set({ text: undo.text, finished: undo.finished, undo: null, changeSummary: null, sheetMessage: null });
    this.scheduleSave();
    await this.flush();
    if (undo.decision && this.state.analysis) await this.saveDecision(undo.decision);
  }

  private async applyProposal(proposal: PromptProposal, finished: boolean, decision?: SectionDecision): Promise<void> {
    const undo: Undo = { text: this.state.text, finished: this.state.finished, ...(decision ? { decision } : {}) };
    const long = [...proposal.content].length > DRAFT_WARNING_LENGTH;
    this.set({
      text: proposal.content, finished, undo, changeSummary: proposal.changeSummary,
      sheetMessage: long ? { kind: "warn", text: LONG_TEXT } : null,
    });
    this.scheduleSave();
    await this.flush();
  }

  /** Una sola llamada a la vez. `action` devuelve el aviso del fallo o `null` si salió bien. */
  private async run(kind: PromptOperation, place: "panel" | "sheet", action: () => Promise<string | null>): Promise<void> {
    if (this.isBusy()) return;
    this.set({ operation: { kind, startedAt: this.services.now() }, panelMessage: null, sheetMessage: null });
    const finish = this.services.track(kind);
    let failure: string | null;
    try {
      // La IA lee lo guardado: antes tiene que ser lo que se ve en la hoja.
      failure = await this.flush()
        ? await action()
        : this.state.saveState === "conflict" ? CONFLICT_FIRST : this.state.saveError ?? SAVE_FAILURE_MESSAGE;
    } catch (error) {
      failure = error instanceof Error && error.name === "ValidationError" ? error.message : GENERIC_FAILURE;
    }
    const message: Message | null = failure ? { kind: "error", text: failure } : null;
    this.set({ operation: null, ...(message ? (place === "panel" ? { panelMessage: message } : { sheetMessage: message }) : {}) });
    finish(failure ? "error" : "ok");
  }

  private async attempt<T>(action: () => Promise<DraftResult<T>>): Promise<DraftResult<T>> {
    try { return await action(); }
    catch { return { ok: false, message: GENERIC_FAILURE }; }
  }

  // ---------- Estado ----------

  private isBusy(): boolean {
    return this.state.operation !== null || this.state.stepping;
  }

  private isWriting(): boolean {
    return this.state.operation !== null && this.state.operation.kind !== "analyze";
  }

  private analysisState(data: Pick<PromptSessionData, "analysis" | "decisions" | "settings">) {
    const length = lengthFields(data.settings);
    const base = { analysis: data.analysis, savedDecisions: data.decisions };
    return {
      ...base,
      decisions: data.decisions,
      length,
      savedLength: length,
      activeKey: pendingSections(base)[0] ?? "role" as PromptSectionKey,
      lastResolved: null,
    };
  }

  private set(patch: Partial<PromptSessionState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
}
