import { createHmac, randomUUID } from "node:crypto";
import { request as httpRequest } from "node:http";

import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { createPrismaClient } from "../../src/infrastructure/persistence/prisma-client";
import { readTestDatabaseUrlSource } from "../support/test-env";
import { E2E_AUTH_SECRET, E2E_PORT, LOGIN_URL } from "./environment";
import { alertWith, button, fakeProvider, lowContrast, moduleLink } from "./helpers";

/**
 * Inicio de sesión en el navegador (SPEC-AUTH-001). Google nunca se visita: se
 * comprueba a dónde manda el botón, y la sesión se crea en la base de pruebas.
 * La vuelta desde Google se prueba en `tests/integration/google-auth.test.ts`.
 */
test.use({ baseURL: LOGIN_URL });

const prisma = createPrismaClient(readTestDatabaseUrlSource()!);
test.afterAll(async () => { await prisma.$disconnect(); });

const users = {
  ana: { email: "ana@example.com", name: "Ana Ficticia" },
  luis: { email: "luis@example.com", name: "" },
} as const;

async function signIn(context: BrowserContext, who: keyof typeof users): Promise<string> {
  const user = await prisma.user.upsert({ where: { email: users[who].email }, update: {}, create: { ...users[who], emailVerified: true } });
  const token = randomUUID();
  await prisma.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + 3_600_000) } });
  const signature = createHmac("sha256", E2E_AUTH_SECRET).update(token).digest("base64");
  await context.addCookies([{ name: "nexo.session_token", value: encodeURIComponent(`${token}.${signature}`), url: LOGIN_URL, httpOnly: true, sameSite: "Lax" }]);
  return token;
}

const account = (page: Page) => page.getByRole("button", { name: /^Cuenta de/ });
const sheet = (page: Page) => page.getByLabel("Texto de tu prompt", { exact: true });
const google = (page: Page) => button(page, "Continuar con Google");

async function createPrompt(page: Page, text: string): Promise<string> {
  await page.goto("/prompts");
  await page.getByLabel("Prompt base").fill(text);
  await button(page, "Analizar prompt").click();
  await expect(page).toHaveURL(/\/prompts\/[0-9a-f-]{36}$/);
  await expect(page.getByText("faltan 4 por definir")).toBeVisible();
  return new URL(page.url()).pathname;
}

test.beforeEach(({ request }) => fakeProvider(request));

test("NEXO-AUTH-006: sin sesión, toda pantalla lleva a la entrada y la IA no responde", async ({ page, request }) => {
  const prompt = `/prompts/${randomUUID()}`;
  for (const path of ["/prompts", "/skills", prompt]) {
    await page.goto(path);
    await expect(page).toHaveURL(`${LOGIN_URL}/login?next=${encodeURIComponent(path)}`);
  }
  await expect(page.getByRole("heading", { name: "Entra a Nexo" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Módulos" })).toHaveCount(0);
  await expect(account(page)).toHaveCount(0);
  const ai = await request.post("/api/ai", { headers: { origin: LOGIN_URL }, data: { call: "skills", input: { action: "analyze", idea: "Idea", target: "codex" } } });
  expect(ai.status()).toBe(401);
  for (const path of ["/api/auth/get-session", "/api/auth/sign-up/email", "/api/auth/ok"]) expect((await request.get(path)).status(), path).toBe(404);
});

test("NEXO-AUTH-004: el botón lleva a Google con los datos correctos y sin pedir nada antes", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (request) => { if (!request.url().startsWith(LOGIN_URL) && !request.url().startsWith("data:")) external.push(request.url()); });
  await page.route("https://accounts.google.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Google simulado</h1>" }));
  await page.goto("/login?next=%2Fskills");
  await expect(google(page)).toBeVisible();
  expect(external).toEqual([]);
  await google(page).click();
  await expect(page.getByRole("heading", { name: "Google simulado" })).toBeVisible();
  const url = new URL(page.url());
  expect(url.searchParams.get("client_id")).toBe("cliente-ficticio");
  expect(url.searchParams.get("redirect_uri")).toBe(`${LOGIN_URL}/api/auth/callback/google`);
  await page.goBack();
  await expect(google(page)).toBeEnabled();
});

test("NEXO-AUTH-010: la entrada explica qué falló y permite reintentar", async ({ page }) => {
  await page.goto("/login?error=email_not_allowed");
  await expect(alertWith(page, "no tiene acceso a este Nexo")).toBeVisible();
  await page.goto("/login?error=codigo_raro");
  await expect(alertWith(page, "No se pudo iniciar sesión con Google.")).toBeVisible();
  await expect(page.getByText("codigo_raro")).toHaveCount(0);
  await page.route("**/api/auth/sign-in/social", (route) => route.abort());
  await google(page).click();
  await expect(alertWith(page, "No se pudo abrir Google.")).toBeVisible();
  await expect(google(page)).toBeEnabled();
});

test("NEXO-AUTH-007: cada cuenta ve solo sus prompts", async ({ page, context, browser }) => {
  await signIn(context, "ana");
  await page.goto("/login?next=%2Fskills");
  await expect(page).toHaveURL(`${LOGIN_URL}/skills`);
  const path = await createPrompt(page, "Prompt privado de Ana.");

  const other = await browser.newContext({ baseURL: LOGIN_URL });
  try {
    await signIn(other, "luis");
    const otherPage = await other.newPage();
    await otherPage.goto(path);
    await expect(otherPage.getByRole("heading", { name: "Este prompt ya no está" })).toBeVisible();
    await expect(otherPage.getByText("Prompt privado de Ana.")).toHaveCount(0);
    await otherPage.goto("/prompts");
    await expect(otherPage.locator(`a[href="${path}"]`)).toHaveCount(0);
    const analysis = await other.request.post("/api/ai", { headers: { origin: LOGIN_URL }, data: { call: "prompts.analyze", input: { projectId: path.split("/").at(-1) } } });
    expect(await analysis.json()).toMatchObject({ ok: false, kind: "not_found" });
  } finally { await other.close(); }

  await page.goto("/prompts");
  await expect(page.locator(`a[href="${path}"]`)).toBeVisible();
});

test("NEXO-AUTH-008: cerrar sesión guarda lo pendiente, invalida la sesión y vuelve a la entrada", async ({ page, context }) => {
  const token = await signIn(context, "ana");
  const path = await createPrompt(page, "Texto inicial.");
  await sheet(page).fill("Texto escrito justo antes de salir.");
  await account(page).click();
  await expect(page.getByText("ana@example.com")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(account(page)).toBeFocused();
  await account(page).click();
  await button(page, "Cerrar sesión").click();
  await expect(page).toHaveURL(`${LOGIN_URL}/login`);
  expect(await prisma.session.count({ where: { token } })).toBe(0);
  await page.goto(path);
  await expect(page).toHaveURL(/\/login\?next=/);
  await signIn(context, "ana");
  await page.goto(path);
  await expect(sheet(page)).toHaveValue("Texto escrito justo antes de salir.");
});

test("NEXO-AUTH-008: si la sesión termina mientras se escribe, el texto sigue en pantalla con un aviso", async ({ page, context }) => {
  const token = await signIn(context, "ana");
  await createPrompt(page, "Texto inicial.");
  await prisma.session.deleteMany({ where: { token } });
  await sheet(page).fill("Texto sin guardar.");
  await expect(page.getByText("Tu sesión terminó.").first()).toBeVisible();
  await expect(sheet(page)).toHaveValue("Texto sin guardar.");
  await account(page).click();
  await button(page, "Cerrar sesión").click();
  await expect(alertWith(page, "cambios sin guardar")).toBeVisible();
  await expect(button(page, "Salir sin guardar")).toBeVisible();
});

test("NEXO-AUTH-002: el modo local no pide cuenta en este equipo y no responde a otro dominio", async ({ page }) => {
  const local = `http://localhost:${E2E_PORT}`;
  await page.goto(`${local}/login`);
  await expect(page).toHaveURL(`${local}/prompts`);
  await expect(account(page)).toHaveCount(0);
  const visit = (headers: Record<string, string>) => new Promise<string>((resolve, reject) => {
    httpRequest({ host: "localhost", port: E2E_PORT, path: "/prompts", headers }, (response) => {
      let body = "";
      response.on("data", (chunk) => { body += chunk; }).on("end", () => resolve(`${response.statusCode} ${response.headers.location ?? ""} ${body}`));
    }).on("error", reject).end();
  });
  expect(await visit({ host: `localhost:${E2E_PORT}` })).toContain("Prompt base");
  const elsewhere: Record<string, string>[] = [{ host: "nexo.example" }, { host: `localhost:${E2E_PORT}`, "x-forwarded-host": "nexo.example" }];
  for (const headers of elsewhere) {
    const answer = await visit(headers);
    expect(answer).toContain("/login?next=%2Fprompts");
    expect(answer).not.toContain("Prompt base");
  }
});

const SIZES = [[390, 844], [768, 1024], [1280, 800], [1440, 900]] as const;

for (const colorScheme of ["light", "dark"] as const) {
  test(`NEXO-AUTH-011: entrada y pantallas legibles y sin desborde en cuatro tamaños (${colorScheme})`, async ({ page, context }, info) => {
    test.setTimeout(90_000);
    const problems: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
    page.on("pageerror", (error) => problems.push(error.message));
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });

    const review = async (name: string, path?: string) => {
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        if (path) await page.goto(path);
        await page.waitForTimeout(250);
        const outside = await page.evaluate(() => {
          const limit = document.documentElement.clientWidth;
          const bar = [...document.querySelectorAll("header a, header button")].filter((node) => { const box = node.getBoundingClientRect(); return box.width > 0 && (box.right > limit + 1 || box.left < -1); });
          return { page: document.documentElement.scrollWidth - limit, bar: bar.map((node) => node.getAttribute("aria-label") ?? node.textContent) };
        });
        expect(outside, `${name} a ${width}px`).toEqual({ page: 0, bar: [] });
        expect(await lowContrast(page), `${name} a ${width}px`).toEqual([]);
        await page.screenshot({ path: info.outputPath(`${name}-${width}-${colorScheme}.png`) });
      }
    };
    await review("entrada", "/login?error=email_not_allowed");
    await signIn(context, "ana");
    await review("prompts", "/prompts");
    await createPrompt(page, "Resume artículos científicos.");
    await review("estudio");
    await account(page).click();
    await review("cuenta");
    await moduleLink(page, "Skills").click();
    await expect(page.getByLabel("Idea de la skill")).toBeVisible();
    await review("skills");
    expect(problems).toEqual([]);
  });
}
