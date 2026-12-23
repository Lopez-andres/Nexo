import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

import { alertWith, button, fakeProvider, moduleLink, pageFits, recordSounds, step } from "./helpers";

/** Estudio de prompts (SPEC-UI-002 y SPEC-PROMPT-006) con el proveedor simulado. Datos ficticios. */

const rewrite = (content: string, changeSummary = "Desarrollé la tarea.") => ({ payload: { content, changeSummary } });
const REWRITTEN = "## Rol\n\nEres editor.\n\n## Tarea\n\nResume el artículo en tres viñetas claras.";
const OTHER_TAB = "Este prompt cambió en otra pestaña.";

const sheet = (page: Page) => page.getByLabel("Texto de tu prompt", { exact: true });
const saveState = (page: Page) => page.locator("#save-state");
const adjustment = (page: Page) => page.getByRole("textbox", { name: "Ajuste libre" });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true, level: 2 });
const summary = (page: Page) => page.getByRole("region", { name: "Resumen del paso" });

/** Entrada → prompt → análisis, sin otro clic (NEXO-UI-002). */
async function start(page: Page, baseText: string): Promise<void> {
  await page.goto("/prompts");
  await page.getByLabel("Prompt base").fill(baseText);
  await button(page, "Analizar prompt").click();
  await expect(page).toHaveURL(/\/prompts\/[0-9a-f-]{36}$/);
  await expect(page.getByText("faltan 4 por definir")).toBeVisible();
}

/** Responde dos secciones, omite una y deja el pie en «Terminar». */
async function answerUntilLast(page: Page): Promise<void> {
  await page.getByLabel("Editor").check();
  await button(page, "Siguiente").click();
  await page.getByLabel("Directivos").check();
  await button(page, "Siguiente").click();
  await expect(heading(page, "Contexto")).toBeVisible();
  await button(page, "Omitir").click();
  await expect(heading(page, "Ejemplos")).toBeVisible();
  await expect(button(page, "Terminar")).toBeVisible();
}

async function finish(page: Page): Promise<void> {
  await answerUntilLast(page);
  await button(page, "Terminar").click();
  await expect(summary(page)).toContainText("Qué cambió");
  await expect(saveState(page)).toHaveText("Guardado");
}

test.beforeEach(async ({ request }) => {
  await fakeProvider(request);
});

test.describe("entrada, barra e historial", () => {
  test("NEXO-UI-001: módulos, estado, sonido y tema recordados", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/prompts$/);
    await expect(page.getByRole("navigation", { name: "Módulos" }).getByRole("link")).toHaveText(["Prompts", "Skills"]);
    await expect(page.getByRole("status", { name: "Estado: Listo" })).toBeVisible();
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
    await button(page, "Tema oscuro").click();
    const chosen = await theme();
    await page.reload();
    expect(await theme()).toBe(chosen);
  });

  test("NEXO-UI-002: no crea un prompt vacío", async ({ page }) => {
    await page.goto("/prompts");
    await button(page, "Analizar prompt").click();
    await expect(page.locator("#base-text-error")).toBeVisible();
    await expect(page).toHaveURL(/\/prompts$/);
  });

  test("NEXO-UI-017 y 023, PROMPT-608: el historial muestra títulos por fecha y se empieza de nuevo", async ({ page }) => {
    await start(page, "Necesito que por favor resumas esto.");
    await expect(page.getByRole("heading", { level: 1, name: "Resumen de un artículo" })).toBeVisible();
    const url = page.url();
    await page.getByRole("link", { name: "Empezar de nuevo" }).click();
    await expect(page.getByLabel("Prompt base")).toHaveValue("");

    const history = page.getByRole("region", { name: "Historial" });
    await expect(history).toContainText("Se guardan tus últimos 10 prompts. Al crear otro, se borra el más antiguo.");
    const today = history.getByRole("region", { name: "Hoy" });
    await expect(today.getByRole("listitem").first()).toHaveText("Resumen de un artículo");
    await expect(history).not.toContainText(/versi[oó]n|\d{1,2}:\d{2}/);
    await today.getByRole("link").first().click();
    await expect(page).toHaveURL(url);
    await expect(sheet(page)).toHaveValue("Necesito que por favor resumas esto.");
  });

  test("NEXO-PROMPT-614: nunca hay más de 10 y el borrado se explica al abrir su dirección", async ({ page }) => {
    await start(page, "El más antiguo.");
    const oldest = page.url();
    for (let index = 0; index < 10; index++) await start(page, `Prompt ${index}`);
    await page.goto("/prompts");
    await expect(page.getByRole("region", { name: "Historial" }).getByRole("listitem")).toHaveCount(10);
    await page.goto(oldest);
    await expect(page.getByRole("heading", { name: "Este prompt ya no está" })).toBeVisible();
  });
});

test.describe("texto único", () => {
  test("NEXO-PROMPT-601 y 602: se guarda solo y al volver está exactamente lo último", async ({ page }) => {
    await start(page, "Texto original.");
    await sheet(page).fill("Texto corregido\n\n  con sangría y emoji 🧩");
    await expect(saveState(page)).toHaveText("Guardando…");
    await expect(saveState(page)).toHaveText("Guardado");
    await page.reload();
    await expect(sheet(page)).toHaveValue("Texto corregido\n\n  con sangría y emoji 🧩");
    await expect(page.getByText(/versi[oó]n/i)).toHaveCount(0);

    // Sale justo después de escribir, sin esperar el guardado.
    await sheet(page).fill("Última palabra");
    await moduleLink(page, "Skills").click();
    await expect(page.getByRole("heading", { name: "Creador de skills" })).toBeVisible();
    await moduleLink(page, "Prompts").click();
    await expect(sheet(page)).toHaveValue("Última palabra");
    await expect(saveState(page)).toHaveText("Guardado");
    await page.reload();
    await expect(sheet(page)).toHaveValue("Última palabra");
  });

  test("NEXO-PROMPT-603: Terminar escribe el prompt y Deshacer recupera la edición a mano", async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await start(page, "Resumir el artículo.");
    expect(await pageFits(page)).toBe(true);
    await sheet(page).fill("Mi edición a mano.");
    await answerUntilLast(page);
    await fakeProvider(request, rewrite(`${REWRITTEN}\n\n## Contexto\n\nInventado.`));
    await button(page, "Terminar").click();
    await expect(summary(page)).toContainText("Desarrollé la tarea.");
    await expect(sheet(page)).toHaveValue(`${REWRITTEN}\n`);
    expect(await pageFits(page)).toBe(true);

    await button(page, "Copiar").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${REWRITTEN}\n`);

    await sheet(page).fill("Seguí corrigiendo el texto de la IA.");
    await button(page, "Deshacer").click();
    await expect(sheet(page)).toHaveValue("Mi edición a mano.");
    // Lo que se corrigió después de la IA también se recupera.
    await button(page, "Deshacer").click();
    await expect(sheet(page)).toHaveValue("Seguí corrigiendo el texto de la IA.");
    await button(page, "Deshacer").click();
    await expect(sheet(page)).toHaveValue("Mi edición a mano.");
    await expect(saveState(page)).toHaveText("Guardado");
    await page.reload();
    await expect(sheet(page)).toHaveValue("Mi edición a mano.");
    await expect(button(page, "Deshacer")).toHaveCount(0);
  });

  test("NEXO-PROMPT-604: si la IA falla, el texto sigue y se puede reintentar", async ({ page, request }) => {
    await start(page, "Texto que no debe perderse.");
    await answerUntilLast(page);
    await fakeProvider(request, { scenario: "500" });
    await button(page, "Terminar").click();
    // Next tiene su propio role="alert" (anuncia la ruta): se busca el texto del error.
    await expect(alertWith(page, "inténtalo de nuevo")).toBeVisible();
    await expect(sheet(page)).toHaveValue("Texto que no debe perderse.");
    await expect(page.getByRole("status", { name: "Estado: Revisa el aviso" })).toBeVisible();
    await fakeProvider(request, rewrite(REWRITTEN));
    await button(page, "Terminar").click();
    await expect(sheet(page)).toHaveValue(`${REWRITTEN}\n`);
  });

  test("NEXO-PROMPT-604: si el guardado falla, avisa y Reintentar lo guarda", async ({ page }) => {
    await start(page, "Texto base.");
    await page.route("**/prompts/**", (route) => route.request().method() === "POST" ? route.abort() : route.continue());
    await sheet(page).fill("Texto sin conexión.");
    await expect(alertWith(page, "Tu texto sigue en esta pantalla")).toBeVisible();
    await expect(sheet(page)).toHaveValue("Texto sin conexión.");
    await page.unroute("**/prompts/**");
    await button(page, "Reintentar").click();
    await expect(saveState(page)).toHaveText("Guardado");
    await page.reload();
    await expect(sheet(page)).toHaveValue("Texto sin conexión.");
  });

  test("un texto vacío no se guarda y se conserva el último", async ({ page }) => {
    await start(page, "Texto válido.");
    await sheet(page).fill("");
    await expect(page.getByText("Un prompt vacío no se guarda")).toBeVisible();
    page.on("dialog", (dialog) => void dialog.accept());
    await page.reload();
    await expect(sheet(page)).toHaveValue("Texto válido.");
  });

  test("NEXO-PROMPT-605: con dos pestañas no se sobrescribe y se elige con qué texto seguir", async ({ page, context }) => {
    await start(page, "Base compartida.");
    const other = await context.newPage();
    await other.goto(page.url());
    await sheet(other).fill("Cambio de la otra pestaña.");
    await expect(saveState(other)).toHaveText("Guardado");

    await sheet(page).fill("Cambio que llega tarde.");
    await expect(page.getByText(OTHER_TAB)).toBeVisible();
    await expect(sheet(page)).toHaveValue("Cambio que llega tarde.");
    await button(page, "Conservar el mío").click();
    await expect(saveState(page)).toHaveText("Guardado");

    await sheet(other).fill("Otro intento.");
    await expect(other.getByText(OTHER_TAB)).toBeVisible();
    await button(other, "Cargar lo guardado").click();
    await expect(sheet(other)).toHaveValue("Cambio que llega tarde.");
  });

  test("NEXO-PROMPT-607: tras terminar, cambiar una sección solo pide ese cambio", async ({ page, request }) => {
    await start(page, "Resumir el artículo.");
    await fakeProvider(request, rewrite(REWRITTEN));
    await finish(page);
    await step(page, "Rol").click();
    await expect(button(page, "Aplicar cambio")).toBeDisabled();
    await page.getByLabel("Analista").check();
    await fakeProvider(request, rewrite(REWRITTEN.replace("editor", "editor y analista"), "Cambié el rol."));
    await button(page, "Aplicar cambio").click();
    await expect(sheet(page)).toHaveValue(/editor y analista/);
    await expect(summary(page)).toContainText("Cambié el rol.");
    await expect(summary(page)).toContainText("Rol establecido: Editor · Analista");
    await expect(button(page, "Aplicar cambio")).toBeDisabled();
  });

  test("Ajuste libre: un atajo rellena el campo y el cambio se aplica sin confirmar", async ({ page, request }) => {
    await start(page, "Escribe un resumen.");
    await button(page, "Agregar un ejemplo").click();
    await expect(adjustment(page)).toHaveValue(/ejemplo/);
    await fakeProvider(request, rewrite("Escribe un resumen con un ejemplo.", "Añadí un ejemplo."));
    await button(page, "Aplicar").click();
    await expect(sheet(page)).toHaveValue("Escribe un resumen con un ejemplo.");
    await expect(adjustment(page)).toHaveValue("");
    await expect(button(page, "Deshacer")).toBeVisible();
  });

  test("Volver a analizar lee el texto actual y conserva el ajuste a medio escribir", async ({ page }) => {
    await start(page, "Texto que se analiza dos veces.");
    await finish(page);
    await adjustment(page).fill("Ajuste a medio escribir");
    await button(page, "Volver a analizar").click();
    await expect(page.getByText("faltan 4 por definir")).toBeVisible();
    await expect(adjustment(page)).toHaveValue("Ajuste a medio escribir");
    await sheet(page).fill("Cambio posterior.");
    await expect(page.getByText("Cambiaste el texto después del análisis")).toBeVisible();
  });

  test("NEXO-UI-015: un prompt de más de 12.000 caracteres avisa sin bloquear", async ({ page, request }) => {
    await start(page, "Resumir el artículo.");
    await answerUntilLast(page);
    await fakeProvider(request, rewrite(`## Tarea\n\n${"palabra ".repeat(1600)}`));
    await button(page, "Terminar").click();
    await expect(page.getByText("supera los 12.000 caracteres")).toBeVisible();
    await expect(button(page, "Copiar")).toBeEnabled();
  });
});

test.describe("franja, preguntas y resumen", () => {
  test("NEXO-UI-018, 019 y 022: la franja dice número, nombre y estado, y el resumen cuenta cada decisión", async ({ page }) => {
    await start(page, "Resumir el artículo.");
    const steps = page.getByRole("navigation", { name: "Secciones del prompt" }).getByRole("button");
    await expect(steps).toHaveCount(7);
    const names = () => steps.evaluateAll((items) => items.map((item) => item.getAttribute("aria-label")));
    expect(await names()).toEqual([
      "Paso 1: Rol, falta", "Paso 2: Tarea, detectado en tu texto", "Paso 3: Audiencia, falta", "Paso 4: Contexto, falta",
      "Paso 5: Tono, detectado en tu texto", "Paso 6: Formato, detectado en tu texto", "Paso 7: Ejemplos, falta",
    ]);
    await expect(steps.first()).toHaveAttribute("aria-current", "step");
    await expect(steps).toHaveText(["1Rol", "2Tarea", "3Audiencia", "4Contexto", "5Tono", "6Formato", "7Ejemplos"]);

    await page.getByLabel("Editor").check();
    await button(page, "Siguiente").click();
    await expect(summary(page)).toContainText("Rol establecido: Editor");
    await expect(heading(page, "Audiencia")).toBeFocused();
    await button(page, "Omitir").click();
    await expect(summary(page)).toContainText("Audiencia: no se incluye");
    await expect(steps).toHaveText(["✓Rol", "2Tarea", "–Audiencia", "4Contexto", "5Tono", "6Formato", "7Ejemplos"]);
    expect((await names())[2]).toBe("Paso 3: Audiencia, omitido");

    // Con teclado.
    await step(page, "Tarea").focus();
    await page.keyboard.press("Enter");
    await expect(heading(page, "Tarea")).toBeVisible();
    await expect(page.getByText("Resumir el artículo en tres viñetas.")).toBeVisible();
  });

  test("lo elegido sigue al recargar y Atrás vuelve a la pregunta anterior", async ({ page }) => {
    await start(page, "Resumir el artículo.");
    await page.getByLabel("Editor").check();
    await button(page, "Siguiente").click();
    await expect(heading(page, "Audiencia")).toBeVisible();
    await page.reload();
    await expect(heading(page, "Audiencia")).toBeVisible();
    await button(page, "Atrás").click();
    await expect(page.getByLabel("Editor")).toBeChecked();
  });

  test("NEXO-AI-007: si el análisis falla, avisa y se puede repetir", async ({ page, request }) => {
    await fakeProvider(request, { scenario: "429" });
    await page.goto("/prompts");
    await page.getByLabel("Prompt base").fill("Análisis que falla primero.");
    await button(page, "Analizar prompt").click();
    await expect(alertWith(page, "inténtalo de nuevo")).toBeVisible();
    await fakeProvider(request);
    await button(page, "Analizar prompt").click();
    await expect(page.getByText("faltan 4 por definir")).toBeVisible();
  });
});

test.describe("hoja del resultado", () => {
  test("NEXO-UI-020 y 021: números de línea alineados y pantalla completa que devuelve el foco", async ({ page }) => {
    const long = `Primera línea.\n\n${"palabra larga ".repeat(40)}\nÚltima línea.`;
    await start(page, long);
    // La copia que numera mide lo mismo que el texto: los números quedan alineados.
    const heights = () => sheet(page).evaluate((area: HTMLTextAreaElement) => ({
      lines: area.previousElementSibling!.childElementCount,
      mirror: area.parentElement!.scrollHeight,
      text: area.scrollHeight,
      hidden: area.scrollHeight - area.clientHeight,
    }));
    expect(await heights()).toMatchObject({ lines: 4, hidden: 0 });
    await sheet(page).fill(Array.from({ length: 1200 }, (_, index) => `Línea ${index} ${"texto ".repeat(index % 30)}`).join("\n").slice(0, 20_000));
    expect((await heights()).hidden).toBe(0);
    expect(await pageFits(page)).toBe(true);

    await sheet(page).fill("Uno\nDos");
    const expand = button(page, "Ver a pantalla completa");
    await expand.click();
    const dialog = page.getByRole("dialog", { name: "Tu prompt" });
    const full = dialog.getByLabel("Texto de tu prompt, pantalla completa");
    await expect(full).toHaveValue("Uno\nDos");
    await full.fill("Uno\nDos\nTres");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(expand).toBeFocused();
    await expect(sheet(page)).toHaveValue("Uno\nDos\nTres");
    await expand.click();
    await button(page, "Cerrar pantalla completa").click();
    await expect(expand).toBeFocused();
  });

  test("NEXO-PROMPT-613: con [DATO] avisa, cancela y descarga el texto exacto con su título", async ({ page }) => {
    const text = "Resume el clima de [DATO: ciudad].\nSegunda línea.";
    await start(page, text);
    await button(page, "Descargar .md").click();
    const dialog = page.getByRole("dialog", { name: "Quedan datos por completar" });
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
    await button(page, "Descargar .md").click();
    const downloadPromise = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Descargar así" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("Resumen-de-un-artículo.md");
    expect(await readFile(await download.path(), "utf8")).toBe(text);
  });

  test("NEXO-PROMPT-613: «Ir a completar» selecciona el dato sin copiar", async ({ page }) => {
    await start(page, "Hola [DATO: nombre].");
    await page.evaluate(() => navigator.clipboard.writeText("sin cambios"));
    await button(page, "Copiar").click();
    await button(page, "Ir a completar").click();
    await expect(sheet(page)).toBeFocused();
    expect(await sheet(page).evaluate((area: HTMLTextAreaElement) => area.value.slice(area.selectionStart, area.selectionEnd))).toBe("[DATO: nombre]");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("sin cambios");
  });
});

test.describe("carga, sonidos y movimiento", () => {
  test("NEXO-UI-024: la carga informa con frases y segundos, y cambia a los 20 y 60 s", async ({ page, request }) => {
    await page.clock.install();
    await fakeProvider(request, { scenario: "timeout" });
    await page.goto("/prompts");
    await page.getByLabel("Prompt base").fill("Análisis lento.");
    await button(page, "Analizar prompt").click();
    const loading = page.locator('[data-loading="prompts.analyze"]');
    await expect(loading).toContainText("Leyendo tu prompt…");
    await expect(page.getByRole("status", { name: "Estado: Analizando tu prompt…" })).toBeVisible();
    await page.clock.runFor(4000);
    await expect(loading).toContainText("Buscando qué secciones faltan…");
    await expect(loading).toContainText(/[45] s/);
    await page.clock.runFor(17_000);
    await expect(loading).toContainText("Sigo trabajando en ello");
    await page.clock.runFor(40_000);
    await expect(loading).toContainText("Está tardando más de lo normal");
  });

  test("NEXO-UI-025: al cambiar de módulo la llamada sigue, la barra lo dice y al volver está el resultado", async ({ page, request }) => {
    await start(page, "Texto que se escribe en segundo plano.");
    await answerUntilLast(page);
    await fakeProvider(request, { ...rewrite(REWRITTEN), delayMs: 1500 });
    await button(page, "Terminar").click();
    await expect(page.locator('[data-loading="prompts.write"]')).toBeVisible();
    await expect(sheet(page)).toHaveJSProperty("readOnly", true);
    await moduleLink(page, "Skills").click();
    await expect(page.getByRole("status", { name: "Estado: Prompts: Escribiendo tu prompt…" })).toBeVisible();
    await expect(page.getByRole("status", { name: "Estado: Prompts: resultado listo" })).toBeVisible();
    await moduleLink(page, "Prompts").click();
    await expect(sheet(page)).toHaveValue(`${REWRITTEN}\n`);
    await expect(page.getByRole("status", { name: "Estado: Listo" })).toBeVisible();
    await page.reload();
    await expect(sheet(page)).toHaveValue(`${REWRITTEN}\n`);
  });

  test("NEXO-PROMPT-601: lo que se escribe durante una llamada a la IA se guarda sin esperarla", async ({ page, request }) => {
    await start(page, "Texto que cambia durante el análisis.");
    await fakeProvider(request, { scenario: "timeout" });
    await sheet(page).fill("Primera edición.");
    await expect(page.getByText("Cambiaste el texto después del análisis")).toBeVisible();
    await button(page, "Volver a analizar").click();
    await expect(page.locator('[data-loading="prompts.analyze"]')).toBeVisible();
    await sheet(page).fill("Escrito mientras la IA trabaja.");
    await expect(saveState(page)).toHaveText("Guardado");
    const other = await page.context().newPage();
    await other.goto(page.url());
    await expect(sheet(other)).toHaveValue("Escrito mientras la IA trabaja.");
  });

  test("NEXO-UI-025: una skill no espera a que termine la llamada de Prompts", async ({ page, request }) => {
    await start(page, "Texto con una llamada lenta.");
    await answerUntilLast(page);
    await fakeProvider(request, { scenario: "timeout" });
    await button(page, "Terminar").click();
    await expect(page.locator('[data-loading="prompts.write"]')).toBeVisible();
    await moduleLink(page, "Skills").click();
    await fakeProvider(request);
    await page.getByLabel("Idea de la skill").fill("Revisar pull requests");
    await button(page, "Analizar idea").click();
    await expect(page.getByRole("heading", { level: 1, name: "revisar-pull-requests" })).toBeVisible();
  });

  test("NEXO-UI-026: cada momento suena y el silencio se recuerda", async ({ page }) => {
    const sounds = await recordSounds(page);
    await start(page, "Prompt con sonidos.");
    expect(await sounds()).toEqual([523, 523, 659, 784, 1047, 1319, 1047]); // inicio y nivel superado
    await button(page, "Siguiente").click();
    await expect(heading(page, "Audiencia")).toBeVisible();
    expect(await sounds()).toEqual([660, 990]);
    await button(page, "Atrás").click();
    expect(await sounds()).toEqual([990, 660]);
    await button(page, "Copiar").click();
    await expect(button(page, "Copiado")).toBeVisible();
    expect(await sounds()).toEqual([988, 1319]);
    await moduleLink(page, "Skills").click();
    await expect(page.getByRole("heading", { name: "Creador de skills" })).toBeVisible();
    expect(await sounds()).toEqual([220, 330]);

    await button(page, "Sonido").click();
    await expect(button(page, "Sonido")).toHaveAttribute("aria-pressed", "false");
    await moduleLink(page, "Prompts").click();
    await expect(sheet(page)).toBeVisible();
    await page.reload();
    await expect(button(page, "Sonido")).toHaveAttribute("aria-pressed", "false");
    await button(page, "Copiar").click();
    expect(await sounds()).toEqual([]);
  });

  for (const reduced of [false, true]) {
    test(`NEXO-UI-027 y 028: deslizamiento entre módulos ${reduced ? "sin" : "con"} movimiento`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
      await page.goto("/prompts");
      const wrap = page.locator("[data-mode] > div");
      const entrance = () => wrap.evaluate((element) => {
        const { animationName, animationDuration } = getComputedStyle(element);
        return { name: animationName.replace(/.*(enter\w+?)(__.*)?$/, "$1"), seconds: parseFloat(animationDuration) };
      });
      expect((await entrance()).name).toBe("none");
      for (const [name, animation] of [["Skills", "enterRight"], ["Prompts", "enterLeft"], ["Skills", "enterRight"]] as const) {
        await moduleLink(page, name).click();
        await expect(page.getByRole("heading", { level: 1, name: `Creador de ${name.toLowerCase()}` })).toBeVisible();
        const { name: actual, seconds } = await entrance();
        expect(actual).toContain(animation);
        expect(seconds).toBeLessThanOrEqual(reduced ? 0.001 : 0.4);
        if (!reduced) expect(seconds).toBeGreaterThan(0.1);
      }
    });
  }
});

test("NEXO-UI-029: mientras la IA escribe, una ventana baja no desplaza la página", async ({ page, request }) => {
  await page.setViewportSize({ width: 980, height: 620 });
  await start(page, "Resume un artículo.");
  await answerUntilLast(page);
  await fakeProvider(request, { ...rewrite(REWRITTEN), delayMs: 1500 });
  await button(page, "Terminar").click();
  await expect(page.getByText("Escribiendo con tus respuestas…")).toBeVisible();
  expect(await pageFits(page)).toBe(true);
  // Lo que no cabe se alcanza desplazando la hoja por dentro.
  await button(page, "Aplicar").scrollIntoViewIfNeeded();
  await expect(button(page, "Aplicar")).toBeInViewport({ ratio: 1 });
  await expect(summary(page)).toContainText("Qué cambió");
  expect(await pageFits(page)).toBe(true);
});

test("NEXO-UI-016: ir a Skills y volver conserva la entrada, el estudio y la skill", async ({ page }) => {
  await page.goto("/prompts");
  await page.getByLabel("Prompt base").fill("A medio escribir.");
  await moduleLink(page, "Skills").click();
  await page.getByLabel("Idea de la skill").fill("Idea a medio escribir.");
  await moduleLink(page, "Prompts").click();
  await expect(page.getByLabel("Prompt base")).toHaveValue("A medio escribir.");

  await button(page, "Analizar prompt").click();
  await expect(page.getByText("faltan 4 por definir")).toBeVisible();
  await page.getByLabel("Editor").check();
  const url = page.url();
  await moduleLink(page, "Skills").click();
  await expect(page.getByLabel("Idea de la skill")).toHaveValue("Idea a medio escribir.");
  await moduleLink(page, "Prompts").click();
  await expect(page).toHaveURL(url);
  await expect(page.getByLabel("Editor")).toBeChecked();
});

test("NEXO-PROMPT-602: si un guardado llega mientras se recarga, aparece el texto más nuevo", async ({ page, context }) => {
  await start(page, "Texto inicial.");
  const other = await context.newPage();
  await other.goto(page.url());
  // El servidor ya leyó el texto anterior cuando la base recibe el nuevo.
  await page.route(page.url(), async (route) => {
    if (route.request().resourceType() !== "document") return route.fallback();
    const response = await route.fetch();
    await sheet(other).fill("Texto más nuevo.");
    await expect(saveState(other)).toHaveText("Guardado");
    await route.fulfill({ response });
  });
  await page.reload();
  await expect(sheet(page)).toHaveValue("Texto más nuevo.");
  // Seguir editando no se toma por un cambio de otra pestaña.
  await sheet(page).fill("Y lo sigo editando.");
  await expect(saveState(page)).toHaveText("Guardado");
  await expect(page.getByText(OTHER_TAB)).toHaveCount(0);
});

test.describe("límite de palabras de la respuesta (SPEC-PROMPT-007)", () => {
  const limitSwitch = (page: Page) => page.getByRole("switch", { name: "Límite de palabras" });
  const limitSlider = (page: Page) => page.getByRole("slider", { name: "Máximo de palabras en la respuesta" });
  const line = (limit: number) => `Límite de palabras en la respuesta: ${limit}.`;

  test("NEXO-PROMPT-701 a 704, 706 y 708: se activa, se mueve y se quita con el teclado, sin la IA", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 1280, height: 720 });
    await start(page, "Resumir el artículo.");
    await expect(limitSwitch(page)).not.toBeChecked();
    await expect(limitSlider(page)).toBeDisabled();

    await limitSwitch(page).focus();
    await page.keyboard.press("Space");
    await expect(sheet(page)).toHaveValue(`Resumir el artículo.\n\n${line(200)}`);
    await page.keyboard.press("Tab");
    await expect(limitSlider(page)).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(limitSlider(page)).toHaveAttribute("aria-valuetext", "250 palabras");
    await page.keyboard.press("End");
    await expect(sheet(page)).toHaveValue(`Resumir el artículo.\n\n${line(1000)}`);
    await page.keyboard.press("Home");
    await expect(sheet(page)).toHaveValue(`Resumir el artículo.\n\n${line(50)}`);
    expect(await pageFits(page)).toBe(true);
    await button(page, "Copiar").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Resumir el artículo.\n\n${line(50)}`);
    await expect(saveState(page)).toHaveText("Guardado");
    await expect(page.getByText("Cambiaste el texto después del análisis")).toHaveCount(0);

    // Sigue al recargar, y lo escrito a mano también mueve el control.
    await page.reload();
    await expect(limitSlider(page)).toHaveValue("50");
    await expect(page.getByText("Cambiaste el texto después del análisis")).toHaveCount(0);
    await sheet(page).fill(`Resumir el artículo.\n\n${line(700)}`);
    await expect(limitSlider(page)).toHaveValue("700");

    await limitSwitch(page).uncheck();
    await expect(sheet(page)).toHaveValue("Resumir el artículo.");
    await expect(page.getByText("Sin límite")).toBeVisible();
    await limitSwitch(page).check();
    await expect(limitSlider(page)).toHaveValue("700");
  });

  test("NEXO-PROMPT-705: Terminar y Ajuste libre conservan la línea, y Deshacer la devuelve", async ({ page, request }) => {
    await start(page, "Resumir el artículo.");
    await limitSwitch(page).check();
    await answerUntilLast(page);
    await fakeProvider(request, { ...rewrite(REWRITTEN), delayMs: 600 });
    await button(page, "Terminar").click();
    await expect(limitSwitch(page)).toBeDisabled();
    await expect(sheet(page)).toHaveValue(`${REWRITTEN}\n\n${line(200)}\n`);
    await expect(limitSwitch(page)).toBeEnabled();

    await fakeProvider(request, rewrite("Prompt breve."));
    await button(page, "Más corto").click();
    await button(page, "Aplicar").click();
    await expect(sheet(page)).toHaveValue(`Prompt breve.\n\n${line(200)}`);
    await limitSwitch(page).uncheck();
    await expect(sheet(page)).toHaveValue("Prompt breve.");
    await button(page, "Deshacer").click();
    await expect(sheet(page)).toHaveValue(`${REWRITTEN}\n\n${line(200)}\n`);
    await expect(limitSwitch(page)).toBeChecked();
  });
});
