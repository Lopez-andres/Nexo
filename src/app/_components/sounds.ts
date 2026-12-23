/**
 * Sonidos de Nexo (SPEC-UI-002, NEXO-UI-026). Se sintetizan en el navegador
 * con Web Audio: no hay archivos ni peticiones. Nunca son la única señal.
 */

export type SoundName = "start" | "levelup" | "coin" | "next" | "back" | "powerup" | "whoosh" | "error" | "warn";

interface Tone {
  readonly freq: number;
  /** Duración en segundos. */
  readonly dur: number;
  readonly type: OscillatorType;
  /** Retraso respecto al inicio, en segundos. */
  readonly at?: number;
  readonly vol: number;
  readonly slideTo?: number;
}

export const SOUND_KEY = "nexo-sound";
export const MASTER_VOLUME = 0.16;
/** Un mismo sonido no se repite antes de este tiempo. */
export const REPEAT_GUARD_MS = 70;

export const SOUNDS: Readonly<Record<SoundName, readonly Tone[]>> = {
  start: [{ freq: 523, slideTo: 784, dur: 0.16, type: "triangle", vol: 0.6 }],
  levelup: [
    { freq: 523, dur: 0.09, type: "square", vol: 0.45 },
    { freq: 659, dur: 0.09, type: "square", vol: 0.45, at: 0.075 },
    { freq: 784, dur: 0.09, type: "square", vol: 0.45, at: 0.15 },
    { freq: 1047, dur: 0.12, type: "square", vol: 0.45, at: 0.225 },
    { freq: 1319, dur: 0.24, type: "triangle", vol: 0.5, at: 0.3 },
    { freq: 1047, dur: 0.24, type: "triangle", vol: 0.4, at: 0.3 },
  ],
  coin: [
    { freq: 988, dur: 0.07, type: "square", vol: 0.55 },
    { freq: 1319, dur: 0.22, type: "square", vol: 0.55, at: 0.07 },
  ],
  next: [
    { freq: 660, dur: 0.05, type: "square", vol: 0.45 },
    { freq: 990, dur: 0.07, type: "square", vol: 0.45, at: 0.05 },
  ],
  back: [
    { freq: 990, dur: 0.05, type: "square", vol: 0.45 },
    { freq: 660, dur: 0.07, type: "square", vol: 0.45, at: 0.05 },
  ],
  powerup: [
    { freq: 392, slideTo: 1568, dur: 0.28, type: "square", vol: 0.4 },
    { freq: 784, slideTo: 1175, dur: 0.18, type: "triangle", vol: 0.5, at: 0.24 },
  ],
  whoosh: [
    { freq: 220, slideTo: 880, dur: 0.2, type: "triangle", vol: 0.45 },
    { freq: 330, slideTo: 1320, dur: 0.2, type: "sine", vol: 0.3 },
  ],
  error: [
    { freq: 196, slideTo: 147, dur: 0.16, type: "sawtooth", vol: 0.5 },
    { freq: 139, slideTo: 98, dur: 0.26, type: "sawtooth", vol: 0.5, at: 0.15 },
  ],
  warn: [
    { freq: 587, dur: 0.09, type: "triangle", vol: 0.6 },
    { freq: 440, dur: 0.14, type: "triangle", vol: 0.6, at: 0.1 },
  ],
};

let context: AudioContext | null = null;
let output: GainNode | null = null;
let enabled: boolean | null = null;
const lastPlayed = new Map<SoundName, number>();
const listeners = new Set<() => void>();

export function isSoundOn(): boolean {
  if (enabled === null) {
    try { enabled = window.localStorage.getItem(SOUND_KEY) !== "off"; }
    catch { enabled = true; }
  }
  return enabled;
}

export function setSoundOn(on: boolean): void {
  enabled = on;
  try { window.localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch { /* sin almacenamiento: dura hasta recargar */ }
  for (const listener of listeners) listener();
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** El navegador solo deja sonar después del primer clic o tecla. */
export function prepareSounds(): void {
  if (context || !isSoundOn() || typeof window.AudioContext === "undefined") return;
  try {
    context = new window.AudioContext();
    output = context.createGain();
    output.gain.value = MASTER_VOLUME;
    output.connect(context.destination);
  } catch { context = null; }
}

export function playSound(name: SoundName): void {
  if (typeof window === "undefined" || !context || !output || !isSoundOn()) return;
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? -Infinity) < REPEAT_GUARD_MS) return;
  lastPlayed.set(name, now);
  try {
    if (context.state === "suspended") void context.resume();
    for (const tone of SOUNDS[name]) playTone(context, output, tone);
  } catch { /* un sonido que falla no interrumpe nada */ }
}

function playTone(ctx: AudioContext, destination: GainNode, tone: Tone): void {
  const start = ctx.currentTime + (tone.at ?? 0);
  const end = start + tone.dur;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = tone.type;
  oscillator.frequency.setValueAtTime(tone.freq, start);
  if (tone.slideTo) oscillator.frequency.exponentialRampToValueAtTime(tone.slideTo, end);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(tone.vol, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  oscillator.connect(gain).connect(destination);
  oscillator.start(start);
  oscillator.stop(end + 0.02);
}
