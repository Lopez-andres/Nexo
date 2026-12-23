import { expect, type APIRequestContext, type Page } from "@playwright/test";

import type { FakeControl } from "../support/fake-anthropic-server";
import { FAKE_ANTHROPIC_URL } from "./environment";

/** Cambia lo que responde el proveedor simulado; sin argumentos vuelve a lo normal. */
export async function fakeProvider(request: APIRequestContext, control: FakeControl = {}): Promise<void> {
  const response = await request.post(`${FAKE_ANTHROPIC_URL}/__control`, { data: control });
  expect(response.status()).toBe(204);
}

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const moduleLink = (page: Page, name: "Prompts" | "Skills") => page.getByRole("navigation", { name: "Módulos" }).getByRole("link", { name });
export const alertWith = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text });
export const step = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^Paso \\d: ${name},`) });
/** La página no se desplaza: el panel y la hoja lo hacen por dentro (NEXO-UI-029). */
export const pageFits = (page: Page) => page.evaluate(() =>
  document.documentElement.scrollHeight <= window.innerHeight && document.documentElement.scrollWidth <= window.innerWidth);

/** Registra los sonidos: cada oscilador que arranca, con su frecuencia. */
export async function recordSounds(page: Page): Promise<() => Promise<number[]>> {
  await page.addInitScript(() => {
    const played: number[] = [];
    Object.assign(window, { nexoTones: played });
    const start = OscillatorNode.prototype.start;
    const set = AudioParam.prototype.setValueAtTime;
    const first = new WeakMap<AudioParam, number>();
    AudioParam.prototype.setValueAtTime = function (value, time) { first.set(this, value); return set.call(this, value, time); };
    OscillatorNode.prototype.start = function (when) { played.push(first.get(this.frequency) ?? 0); return start.call(this, when); };
  });
  return () => page.evaluate(() => (window as unknown as { nexoTones: number[] }).nexoTones.splice(0));
}
