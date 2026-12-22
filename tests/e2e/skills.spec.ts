import { readFile } from "node:fs/promises";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import type { FakeControl } from "../support/fake-anthropic-server";
import { FAKE_ANTHROPIC_URL } from "./environment";

/** SPEC-SKILL-001 de punta a punta con el proveedor simulado. Datos ficticios. */

const SECTIONS = ["purpose", "activation", "instructions", "outputFormat", "examples", "constraints"] as const;

const ANALYSIS = {
  sections: SECTIONS.map((key) => {
    if (key === "purpose") return { key, status: "provided", text: "Detectar cláusulas de riesgo en contratos.", question: null };
    if (key === "instructions") return { key, status: "inferred", text: "1. Lee el contrato.\n2. Marca cada cláusula de riesgo.", question: "¿Quieres que proponga una redacción alternativa?" };
    return { key, status: "missing", text: null, question: `Pregunta para ${key}` };
  }),
  suggestedName: "revisar-contratos",
  suggestedDescription: "Revisa contratos y señala cláusulas de riesgo. Úsala al recibir un contrato.",
};

async function fakeProvider(request: APIRequestContext, control: FakeControl = {}): Promise<void> {
  const response = await request.post(`${FAKE_ANTHROPIC_URL}/__control`, { data: control });
  expect(response.status()).toBe(204);
}

async function analyzeIdea(page: Page, request: APIRequestContext): Promise<void> {
  await fakeProvider(request, { payload: ANALYSIS });
  await page.goto("/skills");
  await page.getByLabel("Idea de la skill").fill("Quiero una skill que revise contratos ficticios.");
  await page.getByRole("button", { name: "Analizar idea" }).click();
  await expect(page.getByText("Análisis listo.")).toBeVisible();
}

const preview = (page: Page) => page.getByLabel("Vista previa de SKILL.md");
const downloadButton = (page: Page) => page.getByRole("button", { name: "Descargar SKILL.md" });
const pill = (page: Page, label: string) => page.getByRole("list", { name: "Secciones de la skill" }).getByRole("button", { name: new RegExp(`^${label}`) });
const nameField = (page: Page) => page.getByLabel("Nombre", { exact: true });
const descriptionField = (page: Page) => page.getByLabel("Descripción", { exact: true });
/** Estudio vacío, sin análisis, en el paso «Nombre y descripción». */
async function byHand(page: Page): Promise<void> {
  await page.goto("/skills");
  await page.getByRole("button", { name: "Escribirla a mano" }).click();
  await pill(page, "Nombre y descripción").click();
}

test.beforeEach(async ({ request }) => {
  await fakeProvider(request);
});

test("NEXO-UI-004: en escritorio, abrir «Tu idea» no desplaza la página", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await analyzeIdea(page, request);
  await page.getByText("Tu idea", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Analizar de nuevo" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
});

test("la barra enlaza el creador de skills", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Módulos" }).getByRole("link", { name: "Skills" }).click();
  await expect(page).toHaveURL(/\/skills$/);
  await expect(page.getByRole("heading", { name: "Creador de skills" })).toBeVisible();
});

test("NEXO-SKILL-001/002 y UI-011: seis secciones con estado, fuente y preguntas, sin pestañas", async ({ page, request }) => {
  await analyzeIdea(page, request);
  await expect(page.getByRole("tab")).toHaveCount(0);
  // Se abre en la primera sección que falta.
  await expect(page.getByText("Paso 2 de 7")).toBeVisible();
  await expect(page.getByText("Pregunta para activation")).toBeVisible();

  await pill(page, "Propósito").click();
  await expect(page.getByLabel("Propósito", { exact: true })).toHaveValue("Detectar cláusulas de riesgo en contratos.");
  await expect(page.getByText("Tomada de tu idea")).toBeVisible();
  await pill(page, "Instrucciones").click();
  await expect(page.getByText("Propuesta por la IA")).toBeVisible();
  await expect(page.getByText("¿Quieres que proponga una redacción alternativa?")).toBeVisible();
  for (const label of ["Cuándo usarla", "Formato de salida", "Ejemplos", "Restricciones"]) {
    await pill(page, label).click();
    await expect(page.getByText("Falta", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: `Omitir sección ${label}` })).toBeVisible();
  }

  await pill(page, "Nombre y descripción").click();
  await expect(nameField(page)).toHaveValue("revisar-contratos");
  await expect(descriptionField(page)).toHaveValue(ANALYSIS.suggestedDescription);
  await expect(preview(page)).toContainText("# Purpose");
});

test("NEXO-SKILL-003/004: omitir una sección quita su encabezado y la vista previa es determinista", async ({ page, request }) => {
  await analyzeIdea(page, request);
  await pill(page, "Ejemplos").click();
  await page.getByLabel("Ejemplos", { exact: true }).fill("Entrada: contrato de prueba.");
  await expect(preview(page)).toContainText("# Examples");
  await page.getByRole("button", { name: "Omitir sección Ejemplos" }).click();
  await expect(page.getByText("Omitida", { exact: true })).toBeVisible();
  await pill(page, "Instrucciones").click();
  await page.getByRole("button", { name: "Omitir sección Instrucciones" }).click();
  await expect(preview(page)).not.toContainText("# Instructions");
  await expect(preview(page)).not.toContainText("# Examples");
  await expect.poll(() => preview(page).textContent()).toBe(
    '---\nname: "revisar-contratos"\ndescription: "Revisa contratos y señala cláusulas de riesgo. Úsala al recibir un contrato."\n---\n\n# Purpose\n\nDetectar cláusulas de riesgo en contratos.\n',
  );
  await pill(page, "Ejemplos").click();
  await page.getByRole("button", { name: "Incluir sección Ejemplos" }).click();
  await expect.poll(() => preview(page).textContent()).toContain("# Examples\n\nEntrada: contrato de prueba.");
});

test("NEXO-SKILL-005/006: un nombre o una descripción inválidos bloquean la descarga y conservan el texto", async ({ page }) => {
  await byHand(page);
  await expect(downloadButton(page)).toBeDisabled();
  await nameField(page).fill("Revisar Contratos");
  await expect(page.locator("#skill-name-error")).toBeVisible();
  await expect(nameField(page)).toHaveAttribute("aria-invalid", "true");
  await descriptionField(page).fill("x".repeat(1025));
  await expect(page.locator("#skill-description-error")).toContainText("1024");
  await expect(downloadButton(page)).toBeDisabled();
  await expect(nameField(page)).toHaveValue("Revisar Contratos");
  await nameField(page).fill("revisar-contratos");
  await descriptionField(page).fill("Revisa contratos.");
  await expect(downloadButton(page)).toBeEnabled();
  await expect(page.getByText("Ninguna sección tiene contenido")).toBeVisible();
});

test("NEXO-SKILL-007: las descripciones alternativas no reemplazan la actual sin acción del usuario", async ({ page, request }) => {
  await analyzeIdea(page, request);
  await pill(page, "Nombre y descripción").click();
  await fakeProvider(request, { payload: { descriptions: ["Primera opción de descripción.", "Segunda opción de descripción."] } });
  await page.getByLabel("Opciones de descripción").selectOption("2");
  await page.getByRole("button", { name: "Proponer descripciones" }).click();
  await expect(page.getByText("Opción 1:")).toBeVisible();
  await expect(page.getByText("Opción 2:")).toBeVisible();
  await expect(page.getByLabel("Descripción", { exact: true })).toHaveValue(ANALYSIS.suggestedDescription);
  await expect(page.getByRole("button", { name: "Usar esta descripción" })).toBeDisabled();
  await page.getByText("Segunda opción de descripción.").click();
  await page.getByRole("button", { name: "Usar esta descripción" }).click();
  await expect(page.getByLabel("Descripción", { exact: true })).toHaveValue("Segunda opción de descripción.");
});

test("NEXO-SKILL-008: el destino elegido cambia las rutas de instalación", async ({ page }) => {
  await byHand(page);
  await nameField(page).fill("revisar-contratos");
  const paths = page.getByRole("region", { name: /Dónde instalarla/ });
  await expect(paths).toContainText("~/.claude/skills/revisar-contratos/SKILL.md");
  await expect(paths).toContainText(".claude/skills/revisar-contratos/SKILL.md");
  await page.getByLabel("Codex", { exact: true }).check();
  await expect(paths).toContainText("~/.agents/skills/revisar-contratos/SKILL.md");
  await page.getByLabel("Gemini", { exact: true }).check();
  await expect(paths).toContainText("~/.gemini/skills/revisar-contratos/SKILL.md");
});

test("NEXO-SKILL-009: el archivo descargado coincide exactamente con la vista previa", async ({ page, request }) => {
  await analyzeIdea(page, request);
  const shown = await preview(page).textContent();
  const downloadPromise = page.waitForEvent("download");
  await downloadButton(page).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("SKILL.md");
  expect(await readFile(await download.path(), "utf8")).toBe(shown);
  await expect(page.getByText("Guárdalo dentro de una carpeta llamada revisar-contratos")).toBeVisible();
});

test("NEXO-SKILL-010: un fallo del proveedor conserva el borrador", async ({ page, request }) => {
  await byHand(page);
  await nameField(page).fill("mi-skill");
  await page.getByText("Tu idea", { exact: true }).click();
  await page.getByLabel("Idea de la skill").fill("Idea que debe sobrevivir al error.");
  await fakeProvider(request, { scenario: "500" });
  await page.getByRole("button", { name: "Analizar de nuevo" }).click();
  await expect(page.getByText("El proveedor de IA no respondió")).toHaveAttribute("role", "alert");
  await expect(page.getByLabel("Idea de la skill")).toHaveValue("Idea que debe sobrevivir al error.");
  await expect(nameField(page)).toHaveValue("mi-skill");
  await expect(page.getByRole("button", { name: "Analizar de nuevo" })).toBeEnabled();
});

test("NEXO-SKILL-011: no llama al proveedor sin acción explícita y avisa antes de salir con cambios sin descargar", async ({ page }) => {
  const providerCalls: string[] = [];
  page.on("request", (sent) => { if (sent.method() === "POST") providerCalls.push(sent.url()); });
  await byHand(page);
  await nameField(page).pressSequentially("borrador");
  expect(providerCalls).toEqual([]);
  let warned = false;
  page.on("dialog", async (dialog) => {
    warned = dialog.type() === "beforeunload";
    await dialog.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => warned).toBe(true);
});
