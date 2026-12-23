import { LOADING_TEXT, type LoadingKind } from "./loading-text";
import { playSound, type SoundName } from "./sounds";

/**
 * Llamadas a la IA en curso, por módulo. Vive fuera de los componentes para
 * que la barra las cuente aunque su pantalla no esté abierta (NEXO-UI-025).
 */

export type ModuleName = "prompts" | "skills";
export type Outcome = "ok" | "error";

export interface ActivityState {
  readonly running: readonly { readonly id: number; readonly module: ModuleName; readonly text: string }[];
  /** Última que terminó y todavía no se ha visto. */
  readonly finished: { readonly module: ModuleName; readonly outcome: Outcome } | null;
}

const MODULE_LABELS: Record<ModuleName, string> = { prompts: "Prompts", skills: "Skills" };
const IDLE: ActivityState = { running: [], finished: null };

let state: ActivityState = IDLE;
let nextId = 0;
const listeners = new Set<() => void>();

function set(next: ActivityState): void {
  state = next;
  for (const listener of listeners) listener();
}

export const getActivity = (): ActivityState => state;
export const getServerActivity = (): ActivityState => IDLE;

export function subscribeActivity(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function startActivity(module: ModuleName, text: string): (outcome: Outcome) => void {
  const id = ++nextId;
  set({ running: [...state.running, { id, module, text }], finished: state.finished?.module === module ? null : state.finished });
  return (outcome) => {
    if (!state.running.some((item) => item.id === id)) return;
    set({ running: state.running.filter((item) => item.id !== id), finished: { module, outcome } });
  };
}

/** La persona ya está viendo el resultado de este módulo. */
export function acknowledgeActivity(module: ModuleName): void {
  if (state.finished?.module === module) set({ ...state, finished: null });
}

/** Anuncia una llamada a la IA en la barra y con sonido; devuelve cómo cerrarla. */
export function trackAiCall(module: ModuleName, kind: LoadingKind, doneSound: SoundName): (outcome: Outcome) => void {
  playSound("start");
  const finish = startActivity(module, LOADING_TEXT[kind].status);
  return (outcome) => {
    playSound(outcome === "ok" ? doneSound : "error");
    finish(outcome);
  };
}

export interface BarStatus { readonly kind: "idle" | "busy" | "error"; readonly text: string }

/** Qué dice la barra: primero lo que pasa aquí y luego lo del otro módulo, con su nombre. */
export function barStatus({ running, finished }: ActivityState, current: ModuleName): BarStatus {
  const here = running.findLast((item) => item.module === current);
  if (here) return { kind: "busy", text: here.text };
  const elsewhere = running.at(-1);
  if (elsewhere) return { kind: "busy", text: `${MODULE_LABELS[elsewhere.module]}: ${elsewhere.text}` };
  if (!finished) return { kind: "idle", text: "Listo" };
  const away = finished.module !== current;
  if (finished.outcome === "error") return { kind: "error", text: away ? `${MODULE_LABELS[finished.module]}: revisa el aviso` : "Revisa el aviso" };
  return { kind: "idle", text: away ? `${MODULE_LABELS[finished.module]}: resultado listo` : "Listo" };
}
