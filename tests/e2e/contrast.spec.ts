import { expect, test, type Page } from "@playwright/test";

import { FAKE_ANTHROPIC_URL } from "./environment";

/** NEXO-UI-012: contraste WCAG AA del texto visible y foco visible, en los dos temas. */

/** Texto visible cuyo contraste con su fondo no llega al mínimo AA. */
async function lowContrast(page: Page): Promise<string[]> {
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
