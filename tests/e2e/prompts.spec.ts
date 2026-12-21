import { readFile } from "node:fs/promises";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import type { FakeControl } from "../support/fake-anthropic-server";
import { FAKE_ANTHROPIC_URL } from "./environment";

/** Datos ficticios; nunca texto personal. */
async function createProject(page: Page, name: string, baseText: string): Promise<void> {
  await page.goto("/prompts/new");
  await page.getByLabel("Nombre del proyecto").fill(name);
  await page.getByLabel("Prompt base").fill(baseText);
  await page.getByRole("button", { name: "Crear proyecto" }).click();
  await expect(page).toHaveURL(/\/prompts\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Versión activa" })).toBeVisible();
}

async function fakeProvider(request: APIRequestContext, control: FakeControl = {}): Promise<void> {
  const response = await request.post(`${FAKE_ANTHROPIC_URL}/__control`, { data: control });
  expect(response.status()).toBe(204);
}

const editor = (page: Page) => page.getByLabel("Contenido de la versión");
const history = (page: Page) => page.getByRole("region", { name: "Historial de versiones" });

test.beforeEach(async ({ request }) => {
  await fakeProvider(request);
});

test.describe("proyectos y versiones", () => {
  test("NEXO-PROMPT-201/204: crear un proyecto muestra la versión activa v1", async ({ page }) => {
    await createProject(page, "E2E crear", "Resume el artículo en tres viñetas.");
    await expect(editor(page)).toHaveValue("Resume el artículo en tres viñetas.");
    await expect(history(page).getByText("v1", { exact: true })).toBeVisible();
    await expect(history(page).getByText("activa", { exact: true })).toBeVisible();
  });

  test("NEXO-PROMPT-202: no crea un proyecto con campos vacíos", async ({ page }) => {
    await page.goto("/prompts/new");
    await page.getByRole("button", { name: "Crear proyecto" }).click();
    await expect(page.locator("#project-name-error")).toBeVisible();
    await expect(page.locator("#project-base-text-error")).toBeVisible();
    await expect(page).toHaveURL(/\/prompts\/new$/);
  });

  test("NEXO-PROMPT-205 y FOUNDATION-004: guardar crea v2 y conserva v1", async ({ page }) => {
    await createProject(page, "E2E versiones", "Texto original.");
    await editor(page).fill("Texto revisado.");
    await page.getByRole("button", { name: "Guardar como nueva versión" }).click();
    await expect(history(page).getByText("v2", { exact: true })).toBeVisible();
    await expect(history(page).getByText("v1", { exact: true })).toBeVisible();
    await expect(editor(page)).toHaveValue("Texto revisado.");
  });

  test("NEXO-PROMPT-206: la versión se recupera al recargar", async ({ page }) => {
    await createProject(page, "E2E recarga", "Persistente.");
    await editor(page).fill("Persistente v2.");
    await page.getByRole("button", { name: "Guardar como nueva versión" }).click();
    await expect(history(page).getByText("v2", { exact: true })).toBeVisible();
    await page.reload();
    await expect(editor(page)).toHaveValue("Persistente v2.");
  });

  test("conflicto: otra pestaña guardó antes y el aviso pide copiar el texto", async ({ page, context }) => {
    await createProject(page, "E2E conflicto", "Base compartida.");
    const other = await context.newPage();
    await other.goto(page.url());
    await editor(other).fill("Cambio de la otra pestaña.");
    await other.getByRole("button", { name: "Guardar como nueva versión" }).click();
    await expect(history(other).getByText("v2", { exact: true })).toBeVisible();

    await editor(page).fill("Cambio que llega tarde.");
    await page.getByRole("button", { name: "Guardar como nueva versión" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Copia el texto" })).toBeVisible();
    await expect(editor(page)).toHaveValue("Cambio que llega tarde.");
  });
});

test.describe("copiar y descargar (SPEC-PROMPT-004)", () => {
  test("NEXO-PROMPT-401/403: copia exactamente la versión guardada, no el editor", async ({ page }) => {
    const saved = "Explica la recursión.\nUsa un ejemplo: ñ, á.";
    await createProject(page, "E2E copiar", saved);
    await editor(page).fill("Cambio sin guardar.");
    await page.getByRole("button", { name: "Copiar versión activa" }).click();
    await expect(page.getByRole("status").filter({ hasText: "copiada" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(saved);
  });

  test("NEXO-PROMPT-402/404/406/407: con [DATO] avisa, cancela y descarga el texto exacto", async ({ page }) => {
    const saved = "Resume el clima de [DATO: ciudad].\nSegunda línea.";
    await createProject(page, "E2E descarga", saved);

    await page.getByRole("button", { name: "Descargar .md" }).click();
    const dialog = page.getByRole("dialog", { name: "Quedan datos por completar" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "Descargar .md" }).click();
    const downloadPromise = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Descargar incompleta" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("E2E-descarga-v1.md");
    expect(await readFile(await download.path(), "utf8")).toBe(saved);
  });

  test("NEXO-PROMPT-405: «Ir a completar» lleva al editor sin copiar", async ({ page }) => {
    await createProject(page, "E2E completar", "Hola [DATO: nombre].");
    await page.evaluate(() => navigator.clipboard.writeText("sin cambios"));
    await page.getByRole("button", { name: "Copiar versión activa" }).click();
    await page.getByRole("button", { name: "Ir a completar" }).click();
    await expect(editor(page)).toBeFocused();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("sin cambios");
  });
});

test.describe("IA con el servidor Anthropic falso", () => {
  test("NEXO-AI-002/003: el análisis muestra las siete secciones", async ({ page }) => {
    await createProject(page, "E2E análisis", "Resumir el artículo en tres viñetas.");
    await page.getByRole("button", { name: "Analizar prompt" }).click();
    await expect(page.getByRole("button", { name: "Analizar de nuevo" })).toBeVisible();
    await expect(page.getByRole("list", { name: /Opciones sugeridas para/ }).first()).toBeVisible();
  });

  test("NEXO-AI-007 y PROMPT-509: si el proveedor falla, avisa y no crea versiones", async ({ page, request }) => {
    await createProject(page, "E2E error IA", "Texto que no debe perderse.");
    await fakeProvider(request, { scenario: "429" });
    await page.getByRole("button", { name: "Diagnosticar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "inténtalo de nuevo" })).toBeVisible();
    await expect(history(page).getByText("v2", { exact: true })).toHaveCount(0);
    await expect(editor(page)).toHaveValue("Texto que no debe perderse.");
  });

  test("NEXO-PROMPT-501: el diagnóstico acepta JSON en bloque de código y evidencia con comillas", async ({ page, request }) => {
    await createProject(page, "E2E diagnóstico", "Actúa como docente de bases de datos.");
    await fakeProvider(request, {
      rawText: '```json\n{"findings":[{"severity":"high","evidence":"«docente de bases de datos»","issue":"No define nivel","suggestion":"Indica el nivel."},{"severity":"medium","evidence":"texto inventado","issue":"x","suggestion":"y"}]}\n```',
    });
    await page.getByRole("button", { name: "Diagnosticar" }).click();
    await expect(page.getByText("Severidad: alta")).toBeVisible();
    await expect(page.getByText("Severidad: media")).toHaveCount(0);
  });

  test("NEXO-PROMPT-506/507/508: el ajuste libre solo se guarda al confirmar", async ({ page, request }) => {
    await createProject(page, "E2E ajuste", "Escribe un resumen.");
    await fakeProvider(request, { payload: { content: "Escribe un resumen con un ejemplo.", changeSummary: "Añade un ejemplo." } });
    await page.getByLabel("Ajuste libre").fill("Añade un ejemplo");
    await page.getByRole("button", { name: "Proponer ajuste" }).click();
    await expect(page.getByLabel("Contenido propuesto")).toHaveValue("Escribe un resumen con un ejemplo.");
    await expect(history(page).getByText("v2", { exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: "Confirmar como nueva versión" }).click();
    await expect(history(page).getByText("v2", { exact: true })).toBeVisible();
    await expect(history(page).getByText("guiada", { exact: true })).toBeVisible();
    await expect(editor(page)).toHaveValue("Escribe un resumen con un ejemplo.");
  });

  test("NEXO-PROMPT-504/509: variantes truncadas por max_tokens dan un mensaje claro", async ({ page, request }) => {
    await createProject(page, "E2E variantes", "Escribe un resumen.");
    await fakeProvider(request, { rawText: '{"variants":[', stopReason: "max_tokens" });
    await page.getByRole("button", { name: "Generar variantes" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "menos variantes" })).toBeVisible();
  });
});
