import { readFile } from "node:fs/promises";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import type { FakeControl } from "../support/fake-anthropic-server";
import { FAKE_ANTHROPIC_URL } from "./environment";

/** Estudio de prompts (SPEC-UI-001) con el proveedor simulado. Datos ficticios. */

async function fakeProvider(request: APIRequestContext, control: FakeControl = {}): Promise<void> {
  const response = await request.post(`${FAKE_ANTHROPIC_URL}/__control`, { data: control });
  expect(response.status()).toBe(204);
}

const rewrite = (content: string, changeSummary = "Desarrollé la tarea.") => ({ payload: { content, changeSummary } });
const REWRITTEN = "## Rol\n\nEres editor.\n\n## Tarea\n\nResume el artículo en tres viñetas claras.";

/** Entrada → proyecto → análisis, sin otro clic (NEXO-UI-002). */
async function start(page: Page, baseText: string): Promise<void> {
  await page.goto("/prompts");
  await page.getByLabel("Prompt base").fill(baseText);
  await page.getByRole("button", { name: "Analizar prompt" }).click();
  await expect(page).toHaveURL(/\/prompts\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Sección 1 de 4 por definir · 0 listas")).toBeVisible();
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sheet = (page: Page, version: number) => page.getByLabel(`Contenido de v${version}`);
const versions = (page: Page) => page.getByLabel("Versión", { exact: true }).locator("option");
const editor = (page: Page) => page.getByLabel("Contenido de la versión");
const saved = (page: Page, version: number) => page.getByRole("status").filter({ hasText: `quedó guardado como v${version}` });

/** Responde dos secciones, omite las otras dos y deja el pie en «Terminar». */
async function answerUntilLast(page: Page): Promise<void> {
  await page.getByLabel("Editor").check();
  await button(page, "Siguiente").click();
  await page.getByLabel("Directivos").check();
  await button(page, "Siguiente").click();
  await expect(page.getByText("Sección 3 de 4")).toBeVisible();
  await button(page, "Omitir").click();
  await expect(page.getByText("Sección 4 de 4")).toBeVisible();
}

test.beforeEach(async ({ request }) => {
  await fakeProvider(request);
});

test.describe("entrada y barra", () => {
  test("NEXO-UI-001: módulos, estado y tema recordado", async ({ page }) => {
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

  test("NEXO-UI-002: no crea un proyecto vacío ni pide nombre", async ({ page }) => {
    await page.goto("/prompts");
    await expect(page.getByLabel("Nombre del proyecto")).toHaveCount(0);
    await button(page, "Analizar prompt").click();
    await expect(page.locator("#base-text-error")).toBeVisible();
    await expect(page).toHaveURL(/\/prompts$/);
  });

  test("NEXO-UI-003: el proyecto aparece entre los recientes y se puede abrir", async ({ page }) => {
    await start(page, "Proyecto reciente de prueba.");
    const url = page.url();
    await page.getByRole("link", { name: "Empezar de nuevo" }).click();
    const recent = page.getByRole("region", { name: "Recientes" });
    await expect(recent.getByRole("listitem").first()).toContainText("Proyecto reciente de prueba.");
    await expect(recent.getByRole("listitem").first()).toContainText("1 versión");
    await recent.getByRole("link").first().click();
    await expect(page).toHaveURL(url);
  });
});

test.describe("recolección y reescritura", () => {
  test("NEXO-UI-004/005/007/013: Terminar guarda una sola versión reescrita, sin las secciones omitidas", async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await start(page, "Resumir el artículo en tres viñetas.");
    const fits = () => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight);
    expect(await fits()).toBe(true);
    await answerUntilLast(page);
    await fakeProvider(request, rewrite(`${REWRITTEN}\n\n## Contexto\n\nInventado.`));
    await button(page, "Terminar").click();

    await expect(saved(page, 2)).toContainText("Desarrollé la tarea.");
    await expect(sheet(page, 2)).toContainText("Resume el artículo en tres viñetas claras.");
    await expect(sheet(page, 2)).not.toContainText("Inventado.");
    await expect(versions(page)).toHaveCount(2);
    await expect(button(page, "Copiar")).toBeVisible();
    expect(await fits()).toBe(true);
    await page.getByText("Texto base", { exact: true }).click();
    expect(await fits()).toBe(true);

    await button(page, "Copiar").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${REWRITTEN}\n`);
    await page.reload();
    await expect(sheet(page, 2)).toContainText("Eres editor.");
  });

  test("NEXO-UI-006: una sección de la franja se puede revisar", async ({ page }) => {
    await start(page, "Resumir el artículo.");
    await page.getByRole("list", { name: "Secciones del prompt" }).getByRole("button", { name: /^Tarea/ }).click();
    await expect(page.getByRole("heading", { name: "Tarea" })).toBeVisible();
    await expect(page.getByText("Resumir el artículo en tres viñetas.")).toBeVisible();
    await expect(button(page, "Omitir sección")).toBeVisible();
  });

  test("NEXO-UI-010/014: si la reescritura falla no se guarda nada y se puede reintentar", async ({ page, request }) => {
    await start(page, "Texto que no debe perderse.");
    await answerUntilLast(page);
    await fakeProvider(request, { scenario: "500" });
    await button(page, "Terminar").click();
    // Next tiene su propio role="alert" (anuncia la ruta): se busca el texto del error.
    await expect(page.getByRole("alert").filter({ hasText: "inténtalo de nuevo" })).toBeVisible();
    await expect(versions(page)).toHaveCount(1);
    await expect(sheet(page, 1)).toContainText("Texto que no debe perderse.");

    await fakeProvider(request, rewrite(REWRITTEN));
    await button(page, "Escribir el prompt").click();
    await expect(saved(page, 2)).toBeVisible();
    await expect(versions(page)).toHaveCount(2);
  });

  test("NEXO-UI-010: «Terminar» no borra una edición a mano sin guardar", async ({ page, request }) => {
    await start(page, "Texto con edición abierta.");
    await answerUntilLast(page);
    await button(page, "Editar").click();
    await editor(page).fill("Mi edición a mano.");
    await fakeProvider(request, rewrite(REWRITTEN));
    await button(page, "Terminar").click();
    await expect(page.getByRole("status").filter({ hasText: "edición a mano sin guardar" })).toBeVisible();
    await expect(editor(page)).toHaveValue("Mi edición a mano.");
    await expect(versions(page)).toHaveCount(1);

    await button(page, "Cancelar").click();
    await expect(page.getByText("edición a mano sin guardar")).toHaveCount(0);
    await button(page, "Terminar").click();
    await expect(saved(page, 2)).toBeVisible();
  });

  test("NEXO-UI-010: «Terminar» no borra una propuesta sin confirmar", async ({ page, request }) => {
    await start(page, "Texto con propuesta abierta.");
    await answerUntilLast(page);
    await fakeProvider(request, rewrite("Propuesta del ajuste.", "Ajuste aplicado."));
    await page.getByLabel("Ajuste libre").fill("Hazlo más corto");
    await button(page, "Refinar con este ajuste").click();
    await expect(page.getByLabel("Contenido propuesto")).toHaveValue("Propuesta del ajuste.");
    await button(page, "Terminar").click();
    await expect(page.getByRole("status").filter({ hasText: "propuesta sin guardar" })).toBeVisible();
    await expect(page.getByLabel("Contenido propuesto")).toHaveValue("Propuesta del ajuste.");
    await expect(versions(page)).toHaveCount(1);
  });

  test("NEXO-UI-010: si no se puede guardar lo reescrito, queda en la hoja como propuesta", async ({ page, context, request }) => {
    await start(page, "Texto con conflicto al guardar.");
    await answerUntilLast(page);
    const other = await context.newPage();
    await other.goto(page.url());
    // La otra pestaña guarda justo antes de que llegue la confirmación.
    await page.route("**/prompts/**", async (route) => {
      if (route.request().postData()?.includes('"action":"confirm"')) {
        await button(other, "Editar").click();
        await editor(other).fill("Guardado desde otra pestaña.");
        await button(other, "Guardar como nueva versión").click();
        await expect(sheet(other, 2)).toBeVisible();
      }
      await route.continue();
    });
    await fakeProvider(request, rewrite(REWRITTEN));
    await button(page, "Terminar").click();
    await expect(page.getByRole("alert").filter({ hasText: "Tu propuesta sigue disponible" })).toBeVisible();
    await expect(page.getByLabel("Contenido propuesto")).toHaveValue(`${REWRITTEN}\n`);
  });

  test("NEXO-UI-016: volver a analizar conserva la edición abierta y el ajuste escrito", async ({ page, request }) => {
    await start(page, "Texto que se analiza dos veces.");
    await answerUntilLast(page);
    await fakeProvider(request, rewrite(REWRITTEN));
    await button(page, "Terminar").click();
    await expect(saved(page, 2)).toBeVisible();
    await page.getByLabel("Ajuste libre").fill("Ajuste a medio escribir");
    await button(page, "Editar").click();
    await editor(page).fill("Edición sin guardar.");
    await fakeProvider(request);
    await button(page, "Analizar v2 de nuevo").click();
    await expect(page.getByText("Sección 1 de 4 por definir")).toBeVisible();
    await expect(editor(page)).toHaveValue("Edición sin guardar.");
    await expect(page.getByLabel("Ajuste libre")).toHaveValue("Ajuste a medio escribir");
  });

  test("NEXO-UI-015: un prompt de más de 12.000 caracteres avisa sin bloquear", async ({ page, request }) => {
    await start(page, "Resumir el artículo.");
    await answerUntilLast(page);
    await fakeProvider(request, rewrite(`## Tarea\n\n${"palabra ".repeat(1600)}`));
    await button(page, "Terminar").click();
    await expect(saved(page, 2)).toContainText("Supera los 12.000 caracteres");
    await expect(button(page, "Copiar")).toBeEnabled();
  });

  test("NEXO-AI-007: si el análisis falla, avisa y se puede repetir", async ({ page, request }) => {
    await fakeProvider(request, { scenario: "429" });
    await page.goto("/prompts");
    await page.getByLabel("Prompt base").fill("Análisis que falla primero.");
    await button(page, "Analizar prompt").click();
    await expect(page.getByRole("alert").filter({ hasText: "inténtalo de nuevo" })).toBeVisible();
    await fakeProvider(request);
    await button(page, "Analizar prompt").click();
    await expect(page.getByText("Sección 1 de 4")).toBeVisible();
  });
});

test.describe("hoja del resultado", () => {
  test("NEXO-UI-008 y PROMPT-506/507/508: el ajuste libre solo se guarda al confirmar", async ({ page, request }) => {
    await start(page, "Escribe un resumen.");
    await fakeProvider(request, rewrite("Escribe un resumen con un ejemplo.", "Añade un ejemplo."));
    await page.getByLabel("Ajuste libre").fill("Añade un ejemplo");
    await button(page, "Refinar con este ajuste").click();
    await expect(page.getByLabel("Contenido propuesto")).toHaveValue("Escribe un resumen con un ejemplo.");
    await expect(page.getByText("Añade un ejemplo.")).toBeVisible();
    await expect(versions(page)).toHaveCount(1);
    await button(page, "Confirmar como nueva versión").click();
    await expect(sheet(page, 2)).toContainText("Escribe un resumen con un ejemplo.");
  });

  test("NEXO-UI-009 y PROMPT-205/403: editar crea v2, conserva v1 y copiar usa la activa", async ({ page }) => {
    await start(page, "Texto original.");
    await button(page, "Editar").click();
    await editor(page).fill("Texto revisado.");
    await button(page, "Guardar como nueva versión").click();
    await expect(sheet(page, 2)).toContainText("Texto revisado.");
    await page.getByLabel("Versión", { exact: true }).selectOption("1");
    await expect(sheet(page, 1)).toContainText("Texto original.");
    await button(page, "Copiar").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Texto revisado.");
  });

  test("conflicto: otra pestaña guardó antes y el aviso pide copiar el texto", async ({ page, context }) => {
    await start(page, "Base compartida.");
    const other = await context.newPage();
    await other.goto(page.url());
    await button(other, "Editar").click();
    await editor(other).fill("Cambio de la otra pestaña.");
    await button(other, "Guardar como nueva versión").click();
    await expect(sheet(other, 2)).toBeVisible();

    await button(page, "Editar").click();
    await editor(page).fill("Cambio que llega tarde.");
    await button(page, "Guardar como nueva versión").click();
    await expect(page.getByRole("alert").filter({ hasText: "Copia el texto" })).toBeVisible();
    await expect(editor(page)).toHaveValue("Cambio que llega tarde.");
  });

  test("NEXO-PROMPT-402/404/406/407: con [DATO] avisa, cancela y descarga el texto exacto", async ({ page }) => {
    const text = "Resume el clima de [DATO: ciudad].\nSegunda línea.";
    await start(page, text);
    await button(page, "Descargar .md").click();
    const dialog = page.getByRole("dialog", { name: "Quedan datos por completar" });
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
    await button(page, "Descargar .md").click();
    const downloadPromise = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Descargar incompleta" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/-v1\.md$/);
    expect(await readFile(await download.path(), "utf8")).toBe(text);
  });

  test("NEXO-PROMPT-405: «Ir a completar» abre el editor sin copiar", async ({ page }) => {
    await start(page, "Hola [DATO: nombre].");
    await page.evaluate(() => navigator.clipboard.writeText("sin cambios"));
    await button(page, "Copiar").click();
    await button(page, "Ir a completar").click();
    await expect(editor(page)).toBeFocused();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("sin cambios");
  });
});

test("NEXO-UI-016: ir a Skills y volver conserva la entrada, el estudio y la skill", async ({ page }) => {
  const nav = (name: string) => page.getByRole("navigation", { name: "Módulos" }).getByRole("link", { name });
  await page.goto("/prompts");
  await page.getByLabel("Prompt base").fill("A medio escribir.");
  await nav("Skills").click();
  await page.getByLabel("Idea de la skill").fill("Idea a medio escribir.");
  await nav("Prompts").click();
  await expect(page.getByLabel("Prompt base")).toHaveValue("A medio escribir.");

  await button(page, "Analizar prompt").click();
  await expect(page.getByText("Sección 1 de 4")).toBeVisible();
  await page.getByLabel("Editor").check();
  const url = page.url();
  await nav("Skills").click();
  await expect(page.getByLabel("Idea de la skill")).toHaveValue("Idea a medio escribir.");
  await nav("Prompts").click();
  await expect(page).toHaveURL(url);
  await expect(page.getByLabel("Editor")).toBeChecked();
});
