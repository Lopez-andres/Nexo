import { expect, test } from "@playwright/test";

import { button, fakeProvider, moduleLink } from "./helpers";
import { MonkeyFailure, runMonkey, seededRandom } from "./monkey";

/**
 * Pruebas Monkey (NEXO-UI-030 y 031): uso al azar contra la versión compilada,
 * la base de pruebas y el proveedor simulado.
 *
 * Más largas o con otra semilla:
 *   MONKEY_ACTIONS=1000 npm run test:monkey
 *   MONKEY_SEED=42 MONKEY_ACTIONS=1000 npm run test:monkey
 */

const actions = Number(process.env.MONKEY_ACTIONS ?? 200);
const seeds = process.env.MONKEY_SEED ? process.env.MONKEY_SEED.split(",").map(Number) : [1, 2, 3, 4];

test.beforeEach(async ({ request }) => fakeProvider(request));
test.afterEach(async ({ request }) => fakeProvider(request));

for (const seed of seeds) {
  test(`NEXO-UI-030: ${actions} acciones al azar con la semilla ${seed}`, async ({ page, request }, testInfo) => {
    test.setTimeout(60_000 + actions * 600);
    const log = await runMonkey(page, { seed, actions });
    await testInfo.attach("acciones", { body: log.join("\n"), contentType: "text/plain" });

    // Después del desorden no queda ninguna carga infinita y la aplicación sigue sirviendo.
    await fakeProvider(request);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.keyboard.press("Escape");
    await expect(page.locator("header").getByRole("status")).not.toHaveAttribute("data-s", "busy", { timeout: 15_000 });
    await page.goto("/prompts");
    await page.getByLabel("Prompt base").fill(`Después de la semilla ${seed}.`);
    await button(page, "Analizar prompt").click();
    await expect(page.getByText("faltan 4 por definir")).toBeVisible();
    await expect(page.getByLabel("Texto de tu prompt", { exact: true })).toHaveValue(`Después de la semilla ${seed}.`);
    await moduleLink(page, "Skills").click();
    await expect(page.getByRole("heading", { name: "Creador de skills" })).toBeVisible();
  });
}

test("NEXO-UI-031: la misma semilla repite las mismas decisiones", () => {
  const draw = (seed: number) => Array.from({ length: 50 }, ((random) => () => random())(seededRandom(seed)));
  expect(draw(7)).toEqual(draw(7));
  expect(draw(7)).not.toEqual(draw(8));
  for (const value of draw(7)) expect(value >= 0 && value < 1).toBe(true);
});

test("NEXO-UI-031: al fallar dice la semilla, las últimas acciones y cómo repetirlo", async ({ page }) => {
  const failure = await runMonkey(page, { seed: 5, actions: 10 }, [
    async () => "todo bien",
    async (current) => {
      await current.evaluate(() => { setTimeout(() => { throw new Error("fallo provocado"); }, 0); });
      await current.waitForTimeout(50);
      return "provocar un fallo";
    },
  ]).catch((error: unknown) => error);
  expect(failure).toBeInstanceOf(MonkeyFailure);
  const { message } = failure as MonkeyFailure;
  expect(message).toContain("fallo provocado");
  expect(message).toContain("Semilla 5, acción 2 de 10");
  expect(message).toMatch(/1\. todo bien\n {2}2\. provocar un fallo/);
  expect(message).toContain("MONKEY_SEED=5 MONKEY_ACTIONS=10 npm run test:monkey");
});
