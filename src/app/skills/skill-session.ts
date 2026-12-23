import type { SkillDraftInput } from "@/application/skill-creator-service";
import {
  SKILL_SECTION_KEYS, serializeSkillMarkdown, validateSkillDraft,
  type SkillDraft, type SkillIssue, type SkillSectionKey,
} from "@/domain/skill";
import { applySkillAnalysis, composeSkillAnswer, emptySkillAnswers, toSkillSections, type SkillAnswer, type SkillAnswers } from "@/domain/skill-answers";
import type { ShapedSkill, SkillAnalysis } from "@/domain/skill-analysis";
import { skillToolLabel, type SkillTarget } from "@/domain/skill-practices";

import type { BannerMessage } from "../_components/banner";
import type { StepState } from "../_components/step-track";
import type { SkillActionResult } from "./handlers";

/**
 * Skill en curso (SPEC-SKILL-001 y 002). Vive en memoria mientras la pestaña
 * esté abierta: ir a Prompts y volver no la pierde, y una llamada a la IA
 * sigue aunque la pantalla no esté montada. No se guarda en ningún sitio.
 */

/** Pasos de la franja: las seis secciones y, al final, nombre y descripción. */
export const SKILL_STEPS = [...SKILL_SECTION_KEYS, "meta"] as const;
export type SkillStep = (typeof SKILL_STEPS)[number];
export type SkillOperation = "analyze" | "describe" | "shape";

interface Shaped extends ShapedSkill {
  readonly target: SkillTarget;
  readonly toolName: string;
  /** Respuestas y herramienta con las que se creó, para saber si después cambiaron. */
  readonly source: string;
}

export interface SkillSessionState {
  readonly started: boolean;
  readonly idea: string;
  readonly target: SkillTarget;
  readonly toolName: string;
  readonly answers: SkillAnswers;
  readonly name: string;
  readonly description: string;
  /** `result` muestra cómo instalarla; no es un paso de la franja. */
  readonly step: SkillStep | "result";
  readonly lastResolved: SkillSectionKey | null;
  readonly variants: readonly string[] | null;
  readonly shaped: Shaped | null;
  readonly operation: { readonly kind: SkillOperation; readonly startedAt: number } | null;
  readonly panelMessage: BannerMessage | null;
  readonly sheetMessage: BannerMessage | null;
  /** Archivo y respuestas de la última descarga. */
  readonly downloaded: string | null;
}

export interface SkillSessionServices {
  analyze(input: { idea: string; target: SkillTarget; toolName: string }): Promise<SkillActionResult<SkillAnalysis>>;
  describe(input: SkillDraftInput & { count: number }): Promise<SkillActionResult<string[]>>;
  shape(input: SkillDraftInput): Promise<SkillActionResult<ShapedSkill>>;
  /** Anuncia el inicio de una llamada a la IA; devuelve cómo anunciar su final. */
  track(kind: SkillOperation): (outcome: "ok" | "error") => void;
  now(): number;
}

export const NETWORK_FAILURE = "No se pudo completar la acción. Tu borrador sigue en pantalla; inténtalo de nuevo.";
export const EMPTY_IDEA = "Describe la idea de la skill antes de analizarla.";
const EMPTY_SKILL = "Todavía no hay nada que moldear. Responde al menos una sección o escribe tu idea.";

const INITIAL: SkillSessionState = {
  started: false, idea: "", target: "claude-code", toolName: "", answers: emptySkillAnswers(), name: "", description: "",
  step: "purpose", lastResolved: null, variants: null, shaped: null, operation: null, panelMessage: null, sheetMessage: null, downloaded: null,
};

const hasContent = (answer: SkillAnswer) => composeSkillAnswer(answer) !== "";
/** Lo que la idea ya dice no se pregunta; lo deducido sí se confirma. */
const needsAnswer = (answer: SkillAnswer) => answer.state === "pending" && answer.origin !== "provided";

export function nextStep({ answers }: Pick<SkillSessionState, "answers">, from: SkillStep | "result"): SkillStep {
  const position = SKILL_SECTION_KEYS.indexOf(from as SkillSectionKey);
  const pending = SKILL_SECTION_KEYS.filter((key) => key !== from && needsAnswer(answers[key]));
  return pending.find((key) => SKILL_SECTION_KEYS.indexOf(key) > position) ?? pending[0] ?? "meta";
}

export function previousStep({ answers }: Pick<SkillSessionState, "answers">, from: SkillStep | "result"): SkillStep | null {
  if (from === "result") return "meta";
  return SKILL_SECTION_KEYS.slice(0, SKILL_STEPS.indexOf(from)).findLast((key) => answers[key].origin !== "provided") ?? null;
}

/** Archivo armado solo con las respuestas de la persona. */
const plainDraft = ({ name, description, answers }: SkillSessionState): SkillDraft => ({ name, description, sections: toSkillSections(answers) });

/** Una sección vacía y una omitida dan el mismo archivo: al crear la skill, las vacías pasan a omitidas. */
const sourceOf = ({ target, toolName, idea, name, description, answers }: SkillSessionState) =>
  JSON.stringify([target, toolName, idea, name, description, SKILL_SECTION_KEYS.map((key) => (answers[key].state === "omitted" ? "" : composeSkillAnswer(answers[key])))]);

export interface SkillFile {
  readonly draft: SkillDraft;
  /** `null` mientras el nombre o la descripción no permitan exportar. */
  readonly markdown: string | null;
  readonly issues: readonly SkillIssue[];
}

/** Lo que muestra la hoja: la skill moldeada o, sin ella, las respuestas tal cual. */
export function skillFile(state: SkillSessionState): SkillFile {
  const draft = state.shaped?.draft ?? plainDraft(state);
  const issues = validateSkillDraft(draft, state.shaped?.target ?? state.target);
  return { draft, issues, markdown: issues.some((issue) => issue.level === "error") ? null : serializeSkillMarkdown(draft) };
}

/** Qué dejó desactualizada a la skill moldeada, si algo cambió. */
export function staleReason(state: SkillSessionState): "tool" | "answers" | null {
  const { shaped } = state;
  if (!shaped || shaped.source === sourceOf(state)) return null;
  return shaped.target !== state.target || shaped.toolName !== state.toolName ? "tool" : "answers";
}

/** Hay algo escrito que se perdería al cerrar o empezar de nuevo. */
export function hasUnsavedSkill(state: SkillSessionState): boolean {
  if (state.operation) return true;
  const source = sourceOf(state);
  return source !== sourceOf({ ...INITIAL, target: state.target, toolName: state.toolName }) && state.downloaded !== source + (state.shaped ? "|shaped" : "");
}

export function stepState(state: SkillSessionState, step: SkillStep): StepState {
  if (step === "meta") return state.name && !validateSkillDraft(plainDraft(state), state.target).some(({ field, level }) => level === "error" && (field === "name" || field === "description")) ? "done" : "pending";
  const answer = state.answers[step];
  if (answer.state === "omitted") return "omitted";
  if (answer.state === "done") return "done";
  return answer.origin === "missing" ? "pending" : "detected";
}

export class SkillSession {
  private state: SkillSessionState = INITIAL;
  private readonly listeners = new Set<() => void>();
  /** Secciones que la persona respondió: otro análisis no las reemplaza. */
  private touched = new Set<SkillSectionKey>();
  /** Cambia al empezar de nuevo: el resultado de una llamada anterior ya no aplica. */
  private round = 0;

  constructor(private readonly services: SkillSessionServices) {}

  readonly getState = (): SkillSessionState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  setIdea(idea: string): void {
    this.set({ idea, panelMessage: null });
  }

  setTool(change: { readonly target?: SkillTarget; readonly toolName?: string }): void {
    if (this.state.operation) return;
    this.set(change);
  }

  setMeta(change: { readonly name?: string; readonly description?: string }): void {
    if (this.state.operation?.kind === "shape") return;
    this.set({ ...change, panelMessage: null });
  }

  startByHand(): void {
    this.set({ started: true, step: "purpose", panelMessage: null });
  }

  goTo(step: SkillStep | "result"): void {
    if (this.state.operation?.kind === "shape") return;
    this.set({ step, panelMessage: null });
  }

  editAnswer(change: { readonly text?: string; readonly selected?: readonly string[] }): void {
    const { step } = this.state;
    if (step === "meta" || step === "result" || this.state.operation?.kind === "shape") return;
    this.touched.add(step);
    this.setAnswer(step, { ...change, state: "pending" });
  }

  /** Avanza al siguiente paso. Sin nada elegido, la sección se omite. */
  next(action: "next" | "skip"): void {
    const { step, operation } = this.state;
    if (step === "meta" || step === "result" || operation) return;
    const answered = action === "next" && hasContent(this.state.answers[step]);
    this.touched.add(step);
    this.setAnswer(step, { state: answered ? "done" : "omitted" });
    this.set({ step: nextStep(this.state, step), lastResolved: step, panelMessage: null });
  }

  back(): void {
    const previous = previousStep(this.state, this.state.step);
    if (previous) this.goTo(previous);
  }

  async analyze(): Promise<void> {
    if (!this.state.idea.trim()) return this.set({ panelMessage: { kind: "error", text: EMPTY_IDEA } });
    const { idea, target, toolName } = this.state;
    await this.call("analyze", "panelMessage", () => this.services.analyze({ idea, target, toolName }), (analysis) => {
      const answers = applySkillAnalysis(this.state.answers, this.touched, analysis);
      return {
        started: true, answers,
        name: this.state.name || (analysis.suggestedName ?? ""),
        description: this.state.description.trim() ? this.state.description : analysis.suggestedDescription ?? "",
        step: nextStep({ answers }, "result"),
        panelMessage: null,
      };
    });
  }

  async describe(count: number): Promise<void> {
    if (!this.requireContent("panelMessage")) return;
    await this.call("describe", "panelMessage", () => this.services.describe({ ...this.draftInput(), count }), (variants) => ({ variants }));
  }

  useVariant(description: string): void {
    this.set({ description, variants: null, panelMessage: { kind: "ok", text: "Descripción reemplazada por la opción elegida." } });
  }

  discardVariants(): void {
    this.set({ variants: null });
  }

  /** Moldea las respuestas según la herramienta. Si falla, nada cambia (NEXO-SKILL-019). */
  async shape(): Promise<void> {
    if (!this.requireContent("sheetMessage")) return;
    const { target, toolName } = this.state;
    const source = sourceOf(this.state);
    await this.call("shape", "sheetMessage", () => this.services.shape(this.draftInput()), (skill) => ({
      shaped: { ...skill, target, toolName, source },
      // Lo que la idea ya decía queda confirmado al crearla.
      answers: Object.fromEntries(SKILL_SECTION_KEYS.map((key) => {
        const answer = this.state.answers[key];
        return [key, answer.state === "pending" ? { ...answer, state: hasContent(answer) ? "done" : "omitted" } : answer];
      })) as Record<SkillSectionKey, SkillAnswer>,
      step: "result",
    }));
  }

  undoShape(): void {
    if (!this.state.shaped || this.state.operation) return;
    this.set({ shaped: null, sheetMessage: { kind: "ok", text: "Volviste al archivo armado solo con tus respuestas." } });
  }

  markDownloaded(): void {
    this.set({ downloaded: sourceOf(this.state) + (this.state.shaped ? "|shaped" : "") });
  }

  restart(): void {
    this.round++;
    this.touched = new Set();
    this.set({ ...INITIAL, target: this.state.target, toolName: this.state.toolName });
  }

  private requireContent(place: "panelMessage" | "sheetMessage"): boolean {
    const { idea, answers } = this.state;
    if (idea.trim() || SKILL_SECTION_KEYS.some((key) => answers[key].state !== "omitted" && hasContent(answers[key]))) return true;
    this.set({ [place]: { kind: "error", text: EMPTY_SKILL } });
    return false;
  }

  private draftInput(): SkillDraftInput {
    const { idea, target, toolName, name, description, answers } = this.state;
    const sections = Object.fromEntries(SKILL_SECTION_KEYS.flatMap((key) => {
      const text = answers[key].state === "omitted" ? "" : composeSkillAnswer(answers[key]);
      return text ? [[key, text]] : [];
    }));
    return { idea: idea.trim(), target, toolName: toolName.trim(), name, description, sections };
  }

  /** Una llamada a la IA a la vez; su resultado se aplica aunque la pantalla no esté abierta. */
  private async call<T>(kind: SkillOperation, place: "panelMessage" | "sheetMessage", run: () => Promise<SkillActionResult<T>>, apply: (data: T) => Partial<SkillSessionState>): Promise<void> {
    if (this.state.operation) return;
    const { round } = this;
    const finish = this.services.track(kind);
    this.set({ operation: { kind, startedAt: this.services.now() }, panelMessage: null, sheetMessage: null });
    let result: SkillActionResult<T>;
    try {
      result = await run();
    } catch {
      result = { ok: false, message: NETWORK_FAILURE };
    }
    if (round !== this.round) return finish("ok");
    this.set(result.ok ? { operation: null, ...apply(result.data) } : { operation: null, [place]: { kind: "error", text: result.message } });
    finish(result.ok ? "ok" : "error");
  }

  private setAnswer(key: SkillSectionKey, change: Partial<SkillAnswer>): void {
    this.set({ answers: { ...this.state.answers, [key]: { ...this.state.answers[key], ...change } } });
  }

  private set(change: Partial<SkillSessionState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}

/** Herramienta con la que se creó el archivo que se ve, o la elegida si no se ha moldeado. */
export function shownTool({ shaped, target, toolName }: SkillSessionState): { readonly target: SkillTarget; readonly label: string } {
  const source = shaped ?? { target, toolName };
  return { target: source.target, label: skillToolLabel(source.target, source.toolName) };
}
