import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

import { validShapedSkillPayload } from "../support/ai-payloads";
import { alertWith, button, fakeProvider, moduleLink, pageFits, recordSounds, step } from "./helpers";

/** SPEC-SKILL-001 y 002 de punta a punta con el proveedor simulado. Datos ficticios. */

const file = (page: Page) => page.getByRole("textbox", { name: "Contenido de SKILL.md" });
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 2, name, exact: true });
const nameField = (page: Page) => page.getByLabel("Nombre", { exact: true });
const descriptionField = (page: Page) => page.getByLabel("Descripción", { exact: true });
const tool = (page: Page) => page.getByRole("combobox", { name: "Herramienta" });

async function analyzeIdea(page: Page, target = "Claude Code"): Promise<void> {
  await page.goto("/skills");
  await page.getByLabel("Idea de la skill").fill("Una skill que revise pull requests ficticios.");
  await page.getByRole("radio", { name: target, exact: true }).check();
  await button(page, "Analizar idea").click();
  await expect(heading(page, "Cuándo usarla")).toBeVisible();
}

/** Responde lo que falta y llega a «Nombre y descripción»; los ejemplos se omiten. */
async function answerAll(page: Page): Promise<void> {
  await button(page, "Siguiente").click();
  await page.getByRole("checkbox", { name: "Leer el diff completo" }).check();
  await page.getByRole("checkbox", { name: "Buscar errores de tipos" }).check();
  await button(page, "Siguiente").click();
  await page.getByRole("checkbox", { name: "Lista por gravedad" }).check();
  await button(page, "Siguiente").click();
  await button(page, "Omitir").click();
  await page.getByRole("checkbox", { name: "No cambiar archivos" }).check();
  await button(page, "Ir al nombre").click();
  await expect(heading(page, "Nombre y descripción")).toBeVisible();
}

async function createSkill(page: Page): Promise<void> {
  await button(page, "Crear skill").click();
  await expect(heading(page, "Tu skill está lista")).toBeVisible();
}

async function byHand(page: Page): Promise<void> {
  await page.goto("/skills");
  await button(page, "Escribirla a mano").click();
  await expect(heading(page, "Propósito")).toBeVisible();
}

test.beforeEach(async ({ request }) => {
  await fakeProvider(request);
});

test("la barra enlaza el creador de skills", async ({ page }) => {
  await page.goto("/");
  await moduleLink(page, "Skills").click();
  await expect(page).toHaveURL(/\/skills$/);
  await expect(page.getByRole("heading", { name: "Creador de skills" })).toBeVisible();
});

test("NEXO-SKILL-001/012 y UI-018: pregunta lo que falta con opciones de la idea y una respuesta propia", async ({ page }) => {
  await analyzeIdea(page);
  await expect(step(page, "Propósito")).toHaveAccessibleName(/detectad/);
  await expect(page.getByText("Paso 2 de 7 · faltan 5 por definir")).toBeVisible();
  await expect(page.getByText("Propuesta por la IA · Pendiente")).toBeVisible();
  await expect(page.getByLabel("Texto detectado (puedes editarlo)")).toHaveValue("Al pedir la revisión de un PR.");
  await button(page, "Siguiente").click();
  await expect(page.getByText("¿Qué pasos debe seguir?")).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(3);
  await expect(page.getByLabel("Tu respuesta (opcional)")).toBeVisible();
});

test("NEXO-SKILL-013: varias opciones y una propia se conservan entre pasos y módulos", async ({ page }) => {
  await analyzeIdea(page);
  await button(page, "Siguiente").click();
  await page.getByRole("checkbox", { name: "Leer el diff completo" }).check();
  await page.getByRole("checkbox", { name: "Comprobar las pruebas" }).check();
  await page.getByLabel("Tu respuesta (opcional)").fill("Citar la línea de cada hallazgo");
  await expect(file(page)).toHaveValue(/# Instructions\n\n- Leer el diff completo\n- Comprobar las pruebas\n\nCitar la línea/);
  await button(page, "Siguiente").click();
  await expect(page.getByRole("region", { name: "Resumen del paso" })).toContainText("Instrucciones definidas");
  await moduleLink(page, "Prompts").click();
  await expect(page.getByLabel("Prompt base")).toBeVisible();
  await moduleLink(page, "Skills").click();
  await expect(heading(page, "Formato")).toBeVisible();
  await button(page, "Atrás").click();
  await expect(page.getByRole("checkbox", { name: "Leer el diff completo" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Buscar errores de tipos" })).not.toBeChecked();
  await expect(page.getByLabel("Tu respuesta (opcional)")).toHaveValue("Citar la línea de cada hallazgo");
});

test("NEXO-SKILL-014: a mano aparecen opciones generales y no se llama a la IA", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (sent) => { if (sent.method() === "POST") posts.push(sent.url()); });
  await byHand(page);
  for (const name of ["Propósito", "Cuándo usarla", "Instrucciones", "Formato", "Ejemplos", "Límites"]) {
    await step(page, name).click();
    await expect(heading(page, name)).toBeVisible();
    expect(await page.getByRole("checkbox").count()).toBeGreaterThanOrEqual(3);
  }
  await page.getByRole("checkbox").first().check();
  await expect(step(page, "Límites")).toHaveAttribute("aria-current", "step");
  expect(posts).toEqual([]);
});

test("NEXO-SKILL-015/016/017: crea la skill, cuenta qué ajustó y Deshacer vuelve a las respuestas", async ({ page }) => {
  await analyzeIdea(page);
  await answerAll(page);
  const before = await file(page).inputValue();
  expect(before).toContain("# Instructions\n\n- Leer el diff completo\n- Buscar errores de tipos");
  expect(before).not.toContain("# Examples");
  await createSkill(page);
  await expect(file(page)).toHaveValue(/# Instructions\n\n1\. Lee el diff completo\./);
  await expect(file(page)).not.toHaveValue(/# Examples/);
  const summary = page.getByRole("region", { name: "Resumen del paso" });
  await expect(summary).toContainText("Qué ajustó la IA: 3 cambios");
  await summary.getByText("Ver qué ajustó la IA (3)").click();
  for (const kind of ["Reordenado", "Precisado", "Agregado"]) await expect(summary.getByText(kind, { exact: true })).toBeVisible();
  await button(page, "Deshacer").click();
  await expect(file(page)).toHaveValue(before);
  await expect(page.getByText("Volviste al archivo armado solo con tus respuestas.")).toBeVisible();
});

test("NEXO-SKILL-018/021: cada herramienta trae sus prácticas con enlace, sus rutas y cómo llamarla", async ({ page }) => {
  await analyzeIdea(page, "Codex");
  await answerAll(page);
  await createSkill(page);
  const pane = page.getByRole("region", { name: "Pasos de la skill" });
  await expect(pane).toContainText("~/.agents/skills/revisar-pull-requests/SKILL.md");
  await expect(pane).toContainText("$revisar-pull-requests");
  await page.getByText("Prácticas aplicadas", { exact: true }).click();
  await expect(page.getByRole("link", { name: "Crear skills en Codex" })).toHaveAttribute("href", /^https:\/\//);

  // Al cambiar de herramienta avisa; el archivo no cambia hasta crearla de nuevo.
  await tool(page).selectOption({ label: "Google Antigravity y Gemini" });
  await expect(page.getByText("Cambiaste de herramienta")).toBeVisible();
  await expect(page.getByText("Moldeada para Codex")).toBeVisible();
  await button(page, "Crear de nuevo").first().click();
  await expect(page.getByText("Moldeada para Google Antigravity y Gemini")).toBeVisible();
  for (const path of ["~/.gemini/config/skills/revisar-pull-requests/SKILL.md", "~/.agents/skills/revisar-pull-requests/SKILL.md"]) {
    await expect(pane.getByText(path, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Skills en Google Antigravity" })).toBeAttached();
});

test("NEXO-SKILL-019: si el moldeado falla, conserva las respuestas, deja descargar y reintentar", async ({ page, request }) => {
  await analyzeIdea(page);
  await answerAll(page);
  const before = await file(page).inputValue();
  for (const control of [{ scenario: "500" as const }, { payload: { name: "x" } }]) {
    await fakeProvider(request, control);
    await button(page, control.payload ? "Reintentar" : "Crear skill").click();
    await expect(page.getByRole("alert").filter({ hasText: control.payload ? "formato" : "no respondió" })).toBeVisible();
    await expect(file(page)).toHaveValue(before);
  }
  const download = page.waitForEvent("download");
  await button(page, "Descargar .md").click();
  expect(await readFile(await (await download).path(), "utf8")).toBe(before);
  await fakeProvider(request);
  await button(page, "Reintentar").click();
  await expect(heading(page, "Tu skill está lista")).toBeVisible();
});

test("NEXO-SKILL-009/020: descarga exactamente lo que se ve y avisa si quedan datos por completar", async ({ page, request }) => {
  await analyzeIdea(page);
  await answerAll(page);
  const payload = validShapedSkillPayload();
  payload.sections[2]!.text = "Entrega la lista en [DATO: ruta del informe].";
  await fakeProvider(request, { payload });
  await createSkill(page);
  await expect(page.getByText("Queda 1 dato por completar")).toBeVisible();
  await button(page, "Descargar .md").click();
  const ask = page.getByRole("dialog");
  await expect(ask).toContainText("1 dato pendiente");
  const started = page.waitForEvent("download");
  await ask.getByRole("button", { name: "Descargar así" }).click();
  const download = await started;
  expect(download.suggestedFilename()).toBe("SKILL.md");
  expect(await readFile(await download.path(), "utf8")).toBe(await file(page).inputValue());
  // «Completar» lleva al paso donde quedó el dato.
  await button(page, "Copiar").click();
  await ask.getByRole("button", { name: "Ir a completar" }).click();
  await expect(heading(page, "Formato")).toBeVisible();
});

test("NEXO-SKILL-005/006: un nombre o una descripción inválidos bloquean la descarga y conservan el texto", async ({ page }) => {
  await byHand(page);
  await step(page, "Nombre").click();
  await expect(button(page, "Descargar .md")).toBeDisabled();
  await nameField(page).fill("Revisar Contratos");
  await expect(page.locator("#skill-name-error")).toBeVisible();
  await expect(nameField(page)).toHaveAttribute("aria-invalid", "true");
  await descriptionField(page).fill("x".repeat(1025));
  await expect(page.locator("#skill-description-error")).toContainText("1024");
  await expect(button(page, "Descargar .md")).toBeDisabled();
  await expect(nameField(page)).toHaveValue("Revisar Contratos");
  await nameField(page).fill("ayuda-claude");
  await expect(page.locator("#skill-name-error")).toContainText("Claude Code no admite");
  await tool(page).selectOption({ label: "Codex" });
  await expect(page.locator("#skill-name-error")).toHaveCount(0);
  await descriptionField(page).fill("Revisa contratos.");
  await expect(button(page, "Descargar .md")).toBeEnabled();
});

test("NEXO-SKILL-007: las descripciones propuestas no reemplazan la actual hasta elegir una", async ({ page, request }) => {
  await analyzeIdea(page);
  await step(page, "Nombre").click();
  const current = await descriptionField(page).inputValue();
  await fakeProvider(request, { payload: { descriptions: ["Primera opción.", "Segunda opción."] } });
  await page.getByLabel("Cuántas descripciones").selectOption("2");
  await button(page, "Proponer otras descripciones").click();
  await expect(page.getByRole("radio", { name: "Primera opción." })).toBeVisible();
  await expect(descriptionField(page)).toHaveValue(current);
  await expect(button(page, "Usar esta descripción")).toBeDisabled();
  await page.getByRole("radio", { name: "Segunda opción." }).check();
  await button(page, "Usar esta descripción").click();
  await expect(descriptionField(page)).toHaveValue("Segunda opción.");
});

test("NEXO-SKILL-010: un fallo al analizar conserva la idea y la elección", async ({ page, request }) => {
  await page.goto("/skills");
  await page.getByLabel("Idea de la skill").fill("Idea que debe sobrevivir al error.");
  await page.getByRole("radio", { name: "Otra" }).check();
  await page.getByLabel("Nombre de la herramienta (opcional)").fill("Mi agente");
  await fakeProvider(request, { scenario: "500" });
  await button(page, "Analizar idea").click();
  await expect(alertWith(page, "no respondió")).toBeVisible();
  await expect(page.getByLabel("Idea de la skill")).toHaveValue("Idea que debe sobrevivir al error.");
  await expect(page.getByLabel("Nombre de la herramienta (opcional)")).toHaveValue("Mi agente");
  await expect(button(page, "Analizar idea")).toBeEnabled();
});

test("volver a analizar no reemplaza lo respondido", async ({ page }) => {
  await analyzeIdea(page);
  await button(page, "Siguiente").click();
  await page.getByLabel("Tu respuesta (opcional)").fill("Lo mío");
  await step(page, "Propósito").click();
  await page.getByText("Tu idea", { exact: true }).click();
  await button(page, "Analizar de nuevo").click();
  await expect(heading(page, "Instrucciones")).toBeVisible();
  await expect(page.getByLabel("Tu respuesta (opcional)")).toHaveValue("Lo mío");
});

test("NEXO-UI-023: Empezar de nuevo pide confirmar solo si hay algo que perder", async ({ page }) => {
  await byHand(page);
  await button(page, "Empezar de nuevo").click();
  await expect(page.getByRole("heading", { name: "Creador de skills" })).toBeVisible();
  await analyzeIdea(page);
  await button(page, "Empezar de nuevo").click();
  const ask = page.getByRole("dialog", { name: "¿Empezar de nuevo?" });
  await ask.getByRole("button", { name: "Seguir con esta" }).click();
  await expect(heading(page, "Cuándo usarla")).toBeVisible();
  await button(page, "Empezar de nuevo").click();
  await ask.getByRole("button", { name: "Sí, empezar de nuevo" }).click();
  await expect(page.getByLabel("Idea de la skill")).toHaveValue("");
});

test("NEXO-SKILL-011: avisa antes de salir con cambios sin descargar, también desde Prompts", async ({ page }) => {
  await byHand(page);
  await step(page, "Nombre").click();
  await nameField(page).pressSequentially("borrador");
  await moduleLink(page, "Prompts").click();
  await expect(page.getByLabel("Prompt base")).toBeVisible();
  let warned = false;
  page.on("dialog", async (dialog) => {
    warned = dialog.type() === "beforeunload";
    await dialog.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => warned).toBe(true);
});

test("NEXO-UI-024/025: la carga dice qué hace, sigue desde Prompts y suena al empezar y al terminar", async ({ page, request }) => {
  const sounds = await recordSounds(page);
  await analyzeIdea(page);
  await answerAll(page);
  await fakeProvider(request, { delayMs: 1500 });
  await sounds();
  await button(page, "Crear skill").click();
  await expect(page.locator("header").getByText("Dando forma a tu skill…")).toBeVisible();
  await moduleLink(page, "Prompts").click();
  await expect(page.locator("header")).toContainText("Skills:");
  await expect(page.locator("header")).toContainText("Skills: resultado listo");
  expect((await sounds()).length).toBeGreaterThan(3);
  await moduleLink(page, "Skills").click();
  await expect(heading(page, "Tu skill está lista")).toBeVisible();
});

for (const size of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 980, height: 700 }]) {
  test(`NEXO-UI-029: en ${size.width}×${size.height} la página no se desplaza en ningún paso`, async ({ page }) => {
    await page.setViewportSize(size);
    await analyzeIdea(page);
    expect(await pageFits(page)).toBe(true);
    await step(page, "Propósito").click();
    await page.getByText("Tu idea", { exact: true }).click();
    await expect(button(page, "Analizar de nuevo")).toBeVisible();
    expect(await pageFits(page)).toBe(true);
    await step(page, "Cuándo usarla").click();
    await answerAll(page);
    expect(await pageFits(page)).toBe(true);
    await createSkill(page);
    await page.getByText("Prácticas aplicadas", { exact: true }).click();
    expect(await pageFits(page)).toBe(true);
  });
}

test("NEXO-UI-029: un nombre y una descripción larguísimos no empujan la página", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await analyzeIdea(page);
  await answerAll(page);
  await nameField(page).fill("Palabra ".repeat(1500));
  await descriptionField(page).fill("x".repeat(5000));
  await expect(alertWith(page, "El nombre")).toBeVisible();
  expect(await pageFits(page)).toBe(true);
});
