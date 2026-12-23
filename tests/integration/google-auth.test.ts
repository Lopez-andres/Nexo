import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { requireTestDatabaseUrl, type GoogleAuthConfiguration } from "@/config/env";
import { createGoogleAuth, type GoogleAuth } from "@/infrastructure/auth/google-auth";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";

/**
 * Inicio de sesión completo contra PostgreSQL con Google simulado: ninguna
 * petición sale del equipo. Credenciales y cuentas son ficticias.
 */
const prisma = createPrismaClient(requireTestDatabaseUrl());
const ORIGIN = "http://localhost:3000";
const config = (allowed: readonly string[] | "any" = ["ana@example.com"], baseURL = ORIGIN): GoogleAuthConfiguration => ({
  clientId: "cliente-ficticio", clientSecret: "secreto-ficticio", secret: "clave-ficticia-solo-para-pruebas-0123456789", baseURL,
  allowedEmails: allowed === "any" ? "any" : new Set(allowed),
});

let key: Awaited<ReturnType<typeof generateKeyPair>>;
/** Lo que Google dice de la persona en la próxima entrada. */
let profile: Record<string, unknown>;
let tokenRequests: URLSearchParams[];

beforeAll(async () => { key = await generateKeyPair("RS256", { extractable: true }); });
beforeEach(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users", "verifications", "rate_limits" CASCADE');
  profile = { sub: "google-1", email: "ana@example.com", email_verified: true, name: "Ana Ficticia", picture: "https://lh3.example/foto" };
  tokenRequests = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith("https://oauth2.googleapis.com/token")) {
      tokenRequests.push(new URLSearchParams(String(init?.body)));
      const idToken = await new SignJWT(profile).setProtectedHeader({ alg: "RS256", kid: "k1" }).setIssuedAt().setExpirationTime("1h")
        .setIssuer("https://accounts.google.com").setAudience("cliente-ficticio").sign(key.privateKey);
      return Response.json({ access_token: "acceso-ficticio", refresh_token: "refresco-ficticio", id_token: idToken, token_type: "Bearer", expires_in: 3600, scope: "openid email profile" });
    }
    if (url.startsWith("https://www.googleapis.com/oauth2/v3/certs")) return Response.json({ keys: [{ ...await exportJWK(key.publicKey), kid: "k1", alg: "RS256", use: "sig" }] });
    throw new Error(`petición externa inesperada: ${url}`);
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
afterAll(async () => { await prisma.$disconnect(); });

/** Cookies de un navegador: acumula y borra las que manda cada respuesta. */
function browser() {
  const jar = new Map<string, string>();
  return {
    jar,
    headers: () => new Headers({ cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "), origin: ORIGIN }),
    keep(response: Response) {
      for (const line of response.headers.getSetCookie()) {
        const [pair = ""] = line.split(";");
        const name = pair.slice(0, pair.indexOf("="));
        if (/max-age=0/i.test(line)) jar.delete(name); else jar.set(name, pair.slice(name.length + 1));
      }
      return response;
    },
  };
}
type Browser = ReturnType<typeof browser>;

const post = (auth: GoogleAuth, client: Browser, path: string, body: object, headers: Record<string, string> = {}) => {
  const all = client.headers();
  for (const [name, value] of Object.entries({ "content-type": "application/json", ...headers })) all.set(name, value);
  return auth.handler(new Request(`${ORIGIN}/api/auth/${path}`, { method: "POST", headers: all, body: JSON.stringify(body) }));
};

async function start(auth: GoogleAuth, client: Browser, callbackURL = "/skills"): Promise<URL> {
  const response = client.keep(await post(auth, client, "sign-in/social", { provider: "google", callbackURL, errorCallbackURL: "/login?next=%2Fskills" }));
  expect(response.status).toBe(200);
  return new URL((await response.json() as { url: string }).url);
}

const callback = async (auth: GoogleAuth, client: Browser, query: Record<string, string>) =>
  client.keep(await auth.handler(new Request(`${ORIGIN}/api/auth/callback/google?${new URLSearchParams(query)}`, { headers: client.headers() })));

async function signIn(auth: GoogleAuth, client = browser()) {
  const google = await start(auth, client);
  const response = await callback(auth, client, { code: "codigo", state: google.searchParams.get("state")! });
  return { client, google, response, location: response.headers.get("location") };
}

describe("inicio de sesión con Google (SPEC-AUTH-001)", () => {
  it("NEXO-AUTH-004: pide a Google solo la identidad, con state y PKCE, y vuelve a donde iba", async () => {
    const auth = createGoogleAuth(config(), prisma);
    const { client, google, location } = await signIn(auth);
    expect(google.origin + google.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(google.searchParams.get("scope")?.split(" ").sort()).toEqual(["email", "openid", "profile"]);
    expect(google.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/callback/google`);
    expect(google.searchParams.get("code_challenge_method")).toBe("S256");
    expect(google.searchParams.get("state")?.length).toBeGreaterThan(20);
    expect(google.toString()).not.toContain("secreto-ficticio");
    expect(tokenRequests[0]?.get("code_verifier")?.length).toBeGreaterThan(40);
    expect(location).toBe("/skills");
    expect(await auth.getUser(client.headers())).toEqual({ id: expect.stringMatching(/^[0-9a-f-]{36}$/), name: "Ana Ficticia", email: "ana@example.com" });
  });

  it("NEXO-AUTH-009: guarda nombre, correo e identificador; ni tokens, ni foto, ni IP, ni navegador", async () => {
    await signIn(createGoogleAuth(config(), prisma));
    expect(await prisma.account.findMany()).toEqual([expect.objectContaining({
      providerId: "google", accountId: "google-1", accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, password: null,
    })]);
    expect(await prisma.session.findMany()).toEqual([expect.objectContaining({ ipAddress: null, userAgent: null })]);
    expect(await prisma.user.findMany()).toEqual([expect.objectContaining({ name: "Ana Ficticia", image: null, emailVerified: true })]);
    expect(await prisma.verification.count()).toBe(0);
  });

  it("volver a entrar usa la misma cuenta aunque cambie el correo en Google", async () => {
    const auth = createGoogleAuth(config("any"), prisma);
    const first = await auth.getUser((await signIn(auth)).client.headers());
    profile = { ...profile, email: "ana.nueva@example.com" };
    const second = await auth.getUser((await signIn(auth)).client.headers());
    expect(second?.id).toBe(first?.id);
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.account.findMany()).toEqual([expect.objectContaining({ accessToken: null, idToken: null })]);
  });

  it.each([
    ["un correo fuera de la lista", { email: "otra@example.com" }],
    ["un correo sin verificar", { email_verified: false }],
  ])("NEXO-AUTH-003: rechaza %s sin crear nada", async (_label, change) => {
    profile = { ...profile, ...change };
    const auth = createGoogleAuth(config(), prisma);
    const { client, location } = await signIn(auth);
    expect(location).toContain("/login?next=%2Fskills&error=email_not_allowed");
    expect(await auth.getUser(client.headers())).toBeNull();
    expect([await prisma.user.count(), await prisma.session.count(), await prisma.account.count()]).toEqual([0, 0, 0]);
  });

  it("NEXO-AUTH-003: quitar un correo de la lista cierra su sesión abierta y no lo deja volver", async () => {
    const { client } = await signIn(createGoogleAuth(config(), prisma));
    const without = createGoogleAuth(config(["luis@example.com"]), prisma);
    expect(await without.getUser(client.headers())).toBeNull();
    expect((await signIn(without)).location).toContain("error=email_not_allowed");
  });

  it("no une cuentas distintas por tener el mismo correo", async () => {
    const auth = createGoogleAuth(config(), prisma);
    await signIn(auth);
    profile = { ...profile, sub: "google-2" };
    const { client, location } = await signIn(auth);
    expect(location).toContain("error=account_not_linked");
    expect(await auth.getUser(client.headers())).toBeNull();
  });

  it("una respuesta que no empezó en este navegador no abre sesión", async () => {
    const auth = createGoogleAuth(config(), prisma);
    const state = (await start(auth, browser())).searchParams.get("state")!;
    const victim = browser();
    const response = await callback(auth, victim, { code: "codigo", state });
    expect(response.headers.get("location")).toContain("/login?next=%2Fskills&error=state_mismatch");
    expect(await auth.getUser(victim.headers())).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });

  it("NEXO-AUTH-010: cancelar en Google vuelve a la entrada", async () => {
    const auth = createGoogleAuth(config(), prisma);
    const client = browser();
    const state = (await start(auth, client)).searchParams.get("state")!;
    const response = await callback(auth, client, { error: "access_denied", state });
    expect(response.headers.get("location")).toContain("/login?next=%2Fskills&error=access_denied");
  });

  it("NEXO-AUTH-008: salir invalida la sesión en la base, no solo la cookie", async () => {
    const auth = createGoogleAuth(config(), prisma);
    const { client } = await signIn(auth);
    const stolen = client.headers();
    expect((await post(auth, client, "sign-out", {})).status).toBe(200);
    expect(await auth.getUser(stolen)).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });

  it("una sesión vencida o una cookie alterada no sirven", async () => {
    const auth = createGoogleAuth(config(), prisma);
    const { client } = await signIn(auth);
    const [name, value] = [...client.jar].find(([cookie]) => cookie.endsWith("session_token"))!;
    const altered = new Headers({ cookie: `${name}=${value.replace(/^./, (letter) => (letter === "a" ? "b" : "a"))}` });
    expect(await auth.getUser(altered)).toBeNull();
    const { expiresAt, createdAt } = await prisma.session.findFirstOrThrow();
    expect(Math.round((expiresAt.getTime() - createdAt.getTime()) / 86_400_000)).toBe(7);
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await auth.getUser(client.headers())).toBeNull();
  });

  it("otro sitio no puede iniciar ni cerrar sesión, ni elegir a dónde se vuelve", async () => {
    const auth = createGoogleAuth(config(), prisma);
    const { client } = await signIn(auth);
    expect((await post(auth, client, "sign-out", {}, { origin: "https://otro.example" })).status).toBe(403);
    expect(await auth.getUser(client.headers())).not.toBeNull();
    expect((await post(auth, client, "sign-in/social", { provider: "google", callbackURL: "https://otro.example/x" })).status).toBe(403);
  });

  it("la cookie no la lee el navegador y con https solo viaja cifrada", async () => {
    const auth = createGoogleAuth(config("any", "https://nexo.example"), prisma);
    const response = await auth.handler(new Request("https://nexo.example/api/auth/sign-in/social", {
      method: "POST", headers: { "content-type": "application/json", origin: "https://nexo.example" }, body: JSON.stringify({ provider: "google", callbackURL: "/prompts" }),
    }));
    const cookies = response.headers.getSetCookie();
    expect(cookies.length).toBeGreaterThan(0);
    for (const cookie of cookies) expect(cookie).toMatch(/^__Secure-nexo\..*HttpOnly.*Secure|^__Secure-nexo\..*Secure.*HttpOnly/i);
  });
});
