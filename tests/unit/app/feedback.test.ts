import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LOADING_TEXT, loadingPhrase, waitMessage, type LoadingKind } from "@/app/_components/loading-text";
import { REPEAT_GUARD_MS, SOUND_KEY, SOUNDS, type SoundName } from "@/app/_components/sounds";

/** Audio simulado: cuenta los tonos que sonarían. */
function fakeAudio() {
  const tones: number[] = [];
  const param = (onSet?: (value: number) => void) => ({ value: 0, setValueAtTime: (value: number) => onSet?.(value), exponentialRampToValueAtTime: () => {} });
  class FakeContext {
    state = "running";
    currentTime = 0;
    destination = {};
    createGain() { return { gain: param(), connect: (target: unknown) => target }; }
    createOscillator() { return { type: "sine", frequency: param((value) => tones.push(value)), connect: (target: unknown) => target, start() {}, stop() {} }; }
  }
  return { tones, FakeContext };
}

function fakeStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), values };
}

describe("NEXO-UI-026: sonidos", () => {
  beforeEach(() => { vi.resetModules(); vi.useFakeTimers({ toFake: ["performance"] }); });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  async function load(storage = fakeStorage()) {
    const audio = fakeAudio();
    vi.stubGlobal("window", { localStorage: storage, AudioContext: audio.FakeContext });
    return { ...audio, storage, sounds: await import("@/app/_components/sounds") };
  }

  it("no suena antes del primer gesto y no se repite en menos de 70 ms", async () => {
    const { sounds, tones } = await load();
    sounds.playSound("coin");
    expect(tones).toEqual([]);
    sounds.prepareSounds();
    sounds.playSound("coin");
    sounds.playSound("coin");
    expect(tones).toEqual([988, 1319]);
    vi.advanceTimersByTime(REPEAT_GUARD_MS);
    sounds.playSound("coin");
    expect(tones).toHaveLength(4);
  });

  it("en silencio no suena nada y la preferencia se recuerda", async () => {
    const { sounds, tones, storage } = await load();
    const listener = vi.fn();
    sounds.subscribeSound(listener);
    sounds.prepareSounds();
    sounds.setSoundOn(false);
    sounds.playSound("levelup");
    expect(tones).toEqual([]);
    expect(listener).toHaveBeenCalledOnce();
    expect(storage.values.get(SOUND_KEY)).toBe("off");

    vi.resetModules();
    const again = await load(storage);
    expect(again.sounds.isSoundOn()).toBe(false);
    again.sounds.prepareSounds();
    again.sounds.playSound("levelup");
    expect(again.tones).toEqual([]);
  });

  it("sin almacenamiento o sin audio no falla", async () => {
    vi.stubGlobal("window", { get localStorage(): never { throw new Error("bloqueado"); } });
    const sounds = await import("@/app/_components/sounds");
    expect(sounds.isSoundOn()).toBe(true);
    sounds.prepareSounds();
    sounds.playSound("error");
    sounds.setSoundOn(false);
    expect(sounds.isSoundOn()).toBe(false);
  });

  it("todas las recetas son breves y audibles", () => {
    for (const [name, tones] of Object.entries(SOUNDS) as [SoundName, (typeof SOUNDS)[SoundName]][]) {
      for (const tone of tones) {
        expect((tone.at ?? 0) + tone.dur, name).toBeLessThanOrEqual(0.6);
        expect(tone.freq, name).toBeGreaterThan(90);
        expect(tone.vol, name).toBeLessThanOrEqual(0.6);
      }
    }
  });
});

describe("NEXO-UI-024: textos de carga", () => {
  it("la frase cambia cada 3 s y da la vuelta", () => {
    for (const kind of Object.keys(LOADING_TEXT) as LoadingKind[]) {
      const { phrases } = LOADING_TEXT[kind];
      expect(new Set(phrases).size).toBeGreaterThanOrEqual(3);
      expect([0, 2, 3, 6, 9].map((second) => loadingPhrase(kind, second))).toEqual([phrases[0], phrases[0], phrases[1], phrases[2], phrases[0]]);
    }
  });

  it("el mensaje cambia a los 20 y a los 60 s y no promete un tiempo", () => {
    const messages = [0, 19, 20, 59, 60, 600].map(waitMessage);
    expect(messages[0]).toBe(messages[1]);
    expect(messages[2]).toBe(messages[3]);
    expect(messages[4]).toBe(messages[5]);
    expect(new Set(messages).size).toBe(3);
    for (const message of messages) expect(message).not.toMatch(/\d/);
  });
});

describe("NEXO-UI-025: la barra cuenta lo que pasa en los dos módulos", () => {
  beforeEach(() => vi.resetModules());

  it("nombra el otro módulo mientras trabaja y al terminar, hasta que se visita", async () => {
    const { acknowledgeActivity, barStatus, getActivity, startActivity } = await import("@/app/_components/activity");
    const status = (module: "prompts" | "skills") => barStatus(getActivity(), module);
    expect(status("prompts")).toEqual({ kind: "idle", text: "Listo" });

    const finish = startActivity("prompts", "Analizando tu prompt…");
    expect(status("prompts")).toEqual({ kind: "busy", text: "Analizando tu prompt…" });
    expect(status("skills")).toEqual({ kind: "busy", text: "Prompts: Analizando tu prompt…" });
    finish("ok");
    expect(status("skills")).toEqual({ kind: "idle", text: "Prompts: resultado listo" });
    expect(status("prompts")).toEqual({ kind: "idle", text: "Listo" });
    acknowledgeActivity("skills");
    expect(status("skills").text).toBe("Prompts: resultado listo");
    acknowledgeActivity("prompts");
    expect(status("skills").text).toBe("Listo");
  });

  it("un fallo se avisa, y empezar de nuevo lo quita", async () => {
    const { barStatus, getActivity, startActivity } = await import("@/app/_components/activity");
    const finish = startActivity("skills", "Analizando tu idea…");
    finish("error");
    finish("ok"); // Cerrar dos veces no cambia nada.
    expect(barStatus(getActivity(), "skills")).toEqual({ kind: "error", text: "Revisa el aviso" });
    expect(barStatus(getActivity(), "prompts")).toEqual({ kind: "error", text: "Skills: revisa el aviso" });
    startActivity("skills", "Analizando tu idea…")("ok");
    expect(barStatus(getActivity(), "skills").text).toBe("Listo");
  });
});
