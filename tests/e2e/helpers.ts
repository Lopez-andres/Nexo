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

/** Texto visible cuyo contraste con su fondo no llega al mínimo AA. */
export async function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    // El lienzo entiende cualquier formato de color y compone las transparencias.
    const paint = (color: string) => { context.fillStyle = color; context.fillRect(0, 0, 1, 1); };
    const pixel = () => [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((value) => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const failures: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>("body *")) {
      const field = element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement;
      const text = field ? element.value : [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join("").trim();
      if (!text || element.closest("[disabled], [aria-hidden=true], option, script, style, nextjs-portal")) continue;
      const box = element.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1 || !element.checkVisibility()) continue;
      const style = getComputedStyle(element);
      // Lo que se pinta detrás: también un hermano, como el indicador del módulo activo.
      const painted = document.elementsFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const chain: Element[] = painted.includes(element) ? painted.slice(painted.indexOf(element)).reverse() : [];
      if (!chain.length) for (let node: Element | null = element; node; node = node.parentElement) chain.unshift(node);
      paint("#fff");
      for (const node of chain) paint(getComputedStyle(node).backgroundColor);
      const background = pixel();
      paint(style.color);
      const [light, dark] = [luminance(pixel()), luminance(background)].sort((a, b) => b - a);
      const ratio = (light! + 0.05) / (dark! + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) failures.push(`${ratio.toFixed(2)} «${text.slice(0, 40)}»`);
    }
    return failures;
  });
}
