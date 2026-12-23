import type { ConsoleMessage, Page, Request } from "@playwright/test";

import { FAKE_ANTHROPIC_URL } from "./environment";

/**
 * Prueba Monkey (NEXO-UI-030 y 031): usa la aplicación al azar y comprueba
 * tras cada acción que sigue sana. Todo el azar sale de la semilla.
 */

export type Random = () => number;

/** Generador mulberry32: rápido, sin dependencias y repetible. */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)]!;

/** Lo que escribiría una persona y lo que nadie espera. Todo es ficticio. */
const TEXTS: readonly string[] = [
  "Resume un artículo ficticio en tres viñetas.", "revisar-contratos", " ", "\n\n\n", "x".repeat(300), "Palabra ".repeat(1500), "x".repeat(13_000),
  "👩‍👩‍👧‍👦🏳️‍🌈 café", "مرحبا بالعالم שלום", "<script>window.monkey = 1</script><img src=x onerror=alert(1)>", "---\nname: otra\n---\n# Purpose",
  "```\nbloque sin cerrar", "[DATO: completar]", "'; DROP TABLE prompt_projects; --", "Nulo:\u0000fin", "-1", "99999999999", "\t| a | b |\n|---|---|",
];
const KEYS = ["Escape", "Enter", "Tab", "Shift+Tab", "Space", "Backspace", "ArrowDown", "ArrowUp", "Home", "End", "PageDown", "ControlOrMeta+a", "ControlOrMeta+z"] as const;
const SIZES = [{ width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 980, height: 700 }, { width: 700, height: 800 }, { width: 375, height: 812 }] as const;
const PROVIDER = [
  {}, {}, {}, {}, {}, {}, {}, {}, { delayMs: 200 }, { delayMs: 900 }, { scenario: "500" }, { scenario: "429" }, { scenario: "401" }, { scenario: "invalid-json" }, { scenario: "invalid-schema" }, { stopReason: "max_tokens" },
] as const;

type Action = (page: Page, random: Random) => Promise<string>;

const CONTROLS = "button, a[href], input, textarea, select, summary";

interface Target { readonly name: string; readonly tag: string; readonly x: number; readonly y: number }

/** Elige un control a la vista (del diálogo abierto, si hay uno) y lo trae a la pantalla. */
async function chooseControl(page: Page, random: Random, selector = CONTROLS, only?: RegExp): Promise<Target | null> {
  // La barra tiene pocos controles y siempre visibles: sin esto se llevaría casi todos los clics.
  const inBar = random() < 0.1;
  return page.evaluate(({ controls, chance, bar, pattern }) => {
    const root = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.querySelector(bar ? "header" : "main") ?? document;
    const usable = [...root.querySelectorAll<HTMLElement>(controls)].filter((element) =>
      element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      && !element.matches(":disabled")
      && (!pattern || new RegExp(pattern).test(element.textContent ?? ""))
      // Nunca sale de la aplicación.
      && !(element instanceof HTMLAnchorElement && element.origin !== location.origin));
    const element = usable[Math.floor(chance * usable.length)];
    if (!element) return null;
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
    const box = element.getBoundingClientRect();
    const label = element.getAttribute("aria-label") ?? (element as HTMLInputElement).labels?.[0]?.textContent ?? element.textContent ?? "";
    return { name: `${element.tagName.toLowerCase()} «${label.trim().slice(0, 40)}»`, tag: element.tagName, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }, { controls: selector, chance: random(), bar: inBar && !only, pattern: only?.source });
}

const click: Action = async (page, random) => {
  const target = await chooseControl(page, random);
  if (!target) return "nada que pulsar";
  if (target.tag === "SELECT") {
    // La lista nativa no se puede pulsar: se cambia con el teclado.
    await page.mouse.click(target.x, target.y);
    await page.keyboard.press("Escape");
    await page.keyboard.press(pick(random, ["ArrowDown", "ArrowUp"]));
    return `cambiar ${target.name}`;
  }
  await page.mouse.click(target.x, target.y);
  return `pulsar ${target.name}`;
};

/** Los botones que hacen avanzar: sin ellos casi nunca se llega al final de un prompt o una skill. */
const advance: Action = async (page, random) => {
  const target = await chooseControl(page, random, "button", /Siguiente|Terminar|Omitir|Ir al nombre|Crear|Aplicar|Deshacer|Analizar|Reintentar|Proponer|Usar esta|Volver a|Sí, empezar|así$/);
  if (!target) return "nada para avanzar";
  await page.mouse.click(target.x, target.y);
  return `pulsar ${target.name}`;
};

const doubleClick: Action = async (page, random) => {
  const target = await chooseControl(page, random, "button, a[href], summary");
  if (!target) return "nada que pulsar dos veces";
  await page.mouse.dblclick(target.x, target.y);
  return `pulsar dos veces ${target.name}`;
};

const clickAnywhere: Action = async (page, random) => {
  const { width, height } = page.viewportSize()!;
  const [x, y] = [Math.floor(random() * width), Math.floor(random() * height)];
  const outside = await page.evaluate(([left, top]) => {
    const link = document.elementFromPoint(left!, top!)?.closest("a");
    return link ? link.origin !== location.origin : false;
  }, [x, y]);
  if (outside) return "enlace externo: se ignora";
  await page.mouse.click(x, y);
  return `pulsar en ${x},${y}`;
};

const write: Action = async (page, random) => {
  const target = await chooseControl(page, random, "textarea, input:not([type=checkbox]):not([type=radio]):not([type=range])");
  if (!target) return "nada donde escribir";
  const text = pick(random, TEXTS);
  await page.mouse.click(target.x, target.y);
  if (random() < 0.5) await page.keyboard.press("ControlOrMeta+a");
  if (text.length < 60 && random() < 0.3) await page.keyboard.type(text);
  else await page.keyboard.insertText(text);
  return `escribir en ${target.name}: ${JSON.stringify(text.slice(0, 30))} (${text.length})`;
};

const press: Action = async (page, random) => {
  const key = pick(random, KEYS);
  // Sin foco en un enlace externo, Enter no puede salir de la aplicación.
  const outside = await page.evaluate(() => document.activeElement instanceof HTMLAnchorElement && document.activeElement.origin !== location.origin);
  if (outside) return "enlace externo: se ignora";
  await page.keyboard.press(key);
  return `tecla ${key}`;
};

const changeModule: Action = async (page, random) => {
  const name = pick(random, ["Prompts", "Skills"]);
  const target = await page.evaluate((label) => {
    if (document.querySelector("dialog[open]")) return null;
    const link = [...document.querySelectorAll("header nav a")].find((item) => item.textContent?.includes(label));
    const box = link?.getBoundingClientRect();
    return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
  }, name);
  if (target) await page.mouse.click(target.x, target.y);
  return `ir a ${name}`;
};

const travel: Action = async (page, random) => {
  const back = random() < 0.65;
  // Al salir de la página, el navegador corta la evaluación: es lo esperado.
  await page.evaluate((backwards) => (backwards ? history.back() : history.forward()), back).catch(() => {});
  await page.waitForTimeout(80);
  // Antes de la primera página no hay aplicación que probar.
  if (!page.url().startsWith("http")) await page.goto("/prompts");
  return back ? "atrás" : "adelante";
};

/** Recarga; si el texto figuraba como guardado, debe volver igual. */
const reload: Action = async (page) => {
  const saved = () => page.evaluate(() => {
    // Recién recargada todavía puede llegar un guardado de la página anterior.
    if (performance.now() < 2500) return null;
    const idle = document.querySelector("#save-state")?.textContent?.trim() === "Guardado" && document.querySelector("header")?.textContent?.includes("Listo");
    return idle ? document.querySelector<HTMLTextAreaElement>("#sheet-text")?.value ?? null : null;
  });
  // En el estudio se espera un momento a que todo esté guardado, para poder comparar.
  if (await page.locator("#save-state").count() > 0) {
    const settled = () => document.querySelector("#save-state")?.textContent?.trim() === "Guardado" && performance.now() > 2500;
    await page.waitForFunction(settled, null, { timeout: 4000 }).catch(() => {});
  }
  const before = await saved();
  await page.reload();
  if (before === null) return "recargar";
  await page.locator("#sheet-text").waitFor({ timeout: 10_000 });
  const after = await page.locator("#sheet-text").inputValue();
  // El carácter nulo no se puede guardar en PostgreSQL y se descarta.
  if (after !== before.replaceAll("\u0000", "")) throw new Error(`Se perdió texto guardado al recargar: ${before.length} caracteres antes y ${after.length} después.`);
  return "recargar y comprobar el texto guardado";
};

const resize: Action = async (page, random) => {
  const size = pick(random, SIZES);
  await page.setViewportSize(size);
  return `tamaño ${size.width}×${size.height}`;
};

const changeProvider: Action = async (page, random) => {
  const control = pick(random, PROVIDER);
  await page.request.post(`${FAKE_ANTHROPIC_URL}/__control`, { data: control });
  return `proveedor ${JSON.stringify(control)}`;
};

const wait: Action = async (page, random) => {
  const milliseconds = Math.floor(random() * 1200);
  await page.waitForTimeout(milliseconds);
  return `esperar ${milliseconds} ms`;
};

const ACTIONS: readonly (readonly [Action, number])[] = [
  [advance, 32], [click, 24], [write, 10], [doubleClick, 7], [press, 6], [clickAnywhere, 4], [changeModule, 3], [travel, 3], [changeProvider, 4], [resize, 2], [reload, 2], [wait, 3],
];
const TOTAL_WEIGHT = ACTIONS.reduce((total, [, weight]) => total + weight, 0);

function chooseAction(random: Random): Action {
  let remaining = random() * TOTAL_WEIGHT;
  return ACTIONS.find(([, weight]) => (remaining -= weight) < 0)?.[0] ?? click;
}

/** Errores que la página no debería producir nunca, sea cual sea la acción. */
function watchProblems(page: Page): readonly string[] {
  const problems: string[] = [];
  const isLocal = (url: string) => /^(blob:|data:|about:)/.test(url) || new URL(url).hostname === "localhost";
  page.on("pageerror", (error) => problems.push(`excepción sin capturar: ${error.message}`));
  page.on("console", (message: ConsoleMessage) => {
    if (message.type() !== "error") return;
    // Volver a un prompt que ya salió de los 10 últimos responde 404 con su propia pantalla.
    if (/status of 404/.test(message.text()) && /\/prompts\/[0-9a-f-]{36}/.test(message.location().url)) return;
    problems.push(`consola: ${message.text().slice(0, 400)} (${message.location().url})`);
  });
  page.on("response", (response) => { if (response.status() >= 500) problems.push(`HTTP ${response.status()} en ${response.request().method()} ${new URL(response.url()).pathname}`); });
  page.on("request", (request: Request) => { if (!isLocal(request.url())) problems.push(`petición fuera de la aplicación: ${new URL(request.url()).origin}`); });
  page.on("dialog", (dialog) => {
    if (dialog.type() !== "beforeunload") problems.push(`diálogo del navegador: ${dialog.type()} «${dialog.message()}»`);
    void dialog.accept().catch(() => {});
  });
  page.on("crash", () => problems.push("la pestaña se cerró sola"));
  return problems;
}

const RESPONSE_LIMIT_MS = 5000;

/** Lo que debe cumplirse después de cualquier acción. */
async function checkHealth(page: Page): Promise<string | null> {
  const probe = page.evaluate(() => {
    const main = document.querySelector("main");
    const { scrollHeight, scrollWidth } = document.documentElement;
    return {
      loading: document.readyState !== "complete",
      hasBar: document.querySelector("header nav") !== null,
      text: main?.innerText.trim() ?? "",
      studio: main?.querySelector("#sheet-text") !== null && main !== null,
      overflow: scrollHeight - innerHeight > 1 || scrollWidth - innerWidth > 1,
      sideways: scrollWidth - innerWidth > 1,
      wide: innerWidth >= 980 && innerHeight >= 700,
      history: document.querySelectorAll('main ul a[href^="/prompts/"]').length,
    };
  });
  const timeout = new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), RESPONSE_LIMIT_MS));
  const state = await Promise.race([probe, timeout]).catch((error: Error) => {
    // Una navegación en curso no es un bloqueo: se mira en la siguiente acción.
    if (/context was destroyed|navigating|Cannot find context/i.test(error.message)) return null;
    throw error;
  });
  if (state === "timeout") return `la página no respondió en ${RESPONSE_LIMIT_MS} ms`;
  if (!state || state.loading) return null;
  if (!state.hasBar) return "desapareció la barra";
  if (!state.text) return "pantalla en blanco";
  if (/No se pudo (abrir|cargar) (este|el) prompt|Application error|This page couldn/i.test(state.text)) return `pantalla de error: ${state.text.slice(0, 120)}`;
  if (state.studio && state.wide && state.overflow) return "la página del estudio se desplaza";
  if (state.sideways) return "la página se desborda a lo ancho";
  if (state.history > 10) return `el historial muestra ${state.history} prompts`;
  return null;
}

export class MonkeyFailure extends Error {}

export interface MonkeyRun { readonly seed: number; readonly actions: number }

/** Ejecuta el recorrido. Al fallar dice la semilla, las últimas acciones y cómo repetirlo. */
export async function runMonkey(page: Page, { seed, actions }: MonkeyRun, extra: readonly Action[] = []): Promise<string[]> {
  const random = seededRandom(seed);
  const problems = watchProblems(page);
  const log: string[] = [];
  const fail = (reason: string): never => {
    throw new MonkeyFailure([
      `${reason}`, `Semilla ${seed}, acción ${log.length} de ${actions}, en ${page.url()}`, "Últimas acciones:", ...log.slice(-15).map((line, index, last) => `  ${log.length - last.length + index + 1}. ${line}`),
      `Repetir: MONKEY_SEED=${seed} MONKEY_ACTIONS=${actions} npm run test:monkey`,
    ].join("\n"));
  };
  await page.goto("/prompts");
  for (let index = 0; index < actions; index++) {
    const action = extra[index] ?? chooseAction(random);
    try {
      log.push(await action(page, random));
    } catch (error) {
      const message = (error as Error).message;
      // La acción cayó justo durante una navegación: no llegó a ocurrir.
      if (!/context was destroyed|navigating|Cannot find context|ERR_ABORTED|interrupted by another navigation/i.test(message)) {
        log.push(`falló «${action.name}»`);
        fail(message);
      }
      log.push("(interrumpida por una navegación)");
    }
    const problem = await checkHealth(page).catch((error: Error) => error.message);
    if (problems.length > 0) fail(problems.join("\n"));
    if (problem) {
      // Un estado intermedio entre dos pantallas se resuelve solo; un fallo permanece.
      await page.waitForTimeout(500);
      const again = await checkHealth(page).catch((error: Error) => error.message);
      if (again) fail(again);
    }
  }
  return log;
}
