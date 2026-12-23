import { expect, test } from "@playwright/test";

import { FAKE_ANTHROPIC_URL } from "./environment";
import { lowContrast } from "./helpers";

/** NEXO-UI-012: contraste WCAG AA del texto visible y foco visible, en los dos temas. */

for (const theme of ["light", "dark"] as const) {
  test(`NEXO-UI-012: contraste y foco en el tema ${theme}`, async ({ page, request }) => {
    await request.post(`${FAKE_ANTHROPIC_URL}/__control`, { data: {} });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const check = async (screen: string) => {
      await page.waitForTimeout(600); // deja terminar las transiciones de color
      expect(await lowContrast(page), screen).toEqual([]);
    };
    await page.goto("/prompts");
    await page.getByRole("button", { name: "Cargar ejemplo" }).click();
    await check("entrada de prompts");
    await page.keyboard.press("Shift+Tab"); // de «Cargar ejemplo» a «Analizar prompt»
    const focused = await page.evaluate(() => {
      const element = document.activeElement!;
      const style = getComputedStyle(element);
      return `${element.tagName} «${element.textContent?.slice(0, 30)}» ${style.outlineStyle} ${style.boxShadow}`;
    });
    expect(focused, "foco visible").toMatch(/solid|auto|rgb/);

    await page.getByRole("button", { name: "Analizar prompt" }).click();
    await expect(page.getByText("faltan 4 por definir")).toBeVisible();
    await check("estudio de prompts");
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByRole("button", { name: "Omitir", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Ejemplos", exact: true })).toBeVisible();
    await request.post(`${FAKE_ANTHROPIC_URL}/__control`, { data: { payload: { content: "## Tarea\n\nResume [DATO: artículo].", changeSummary: "Aclaré la tarea." } } });
    await page.getByRole("button", { name: "Terminar" }).click();
    await expect(page.getByRole("region", { name: "Resumen del paso" }).getByText("Aclaré la tarea.")).toBeVisible();
    await check("hoja con el prompt guardado");

    await request.post(`${FAKE_ANTHROPIC_URL}/__control`, { data: {} });
    await page.goto("/skills");
    await check("entrada de skills");
    await page.getByLabel("Idea de la skill").fill("Una skill ficticia.");
    await page.getByRole("button", { name: "Analizar idea" }).click();
    await expect(page.getByRole("heading", { name: "Cuándo usarla", exact: true })).toBeVisible();
    await check("estudio de skills");
    await page.getByRole("button", { name: /^Paso 7:/ }).click();
    await page.getByRole("button", { name: "Crear skill" }).click();
    await expect(page.getByRole("heading", { name: "Tu skill está lista" })).toBeVisible();
    await page.getByText("Ver qué ajustó la IA").click();
    await page.getByRole("combobox", { name: "Herramienta" }).selectOption("codex");
    await check("skill creada, con aviso");

    // La comprobación no está vacía: un texto casi invisible se detecta.
    await page.evaluate(() => {
      const probe = document.createElement("p");
      probe.textContent = "sonda";
      probe.style.color = getComputedStyle(document.body).backgroundColor;
      document.querySelector("main")!.prepend(probe);
    });
    expect(await lowContrast(page)).toHaveLength(1);
  });
}
