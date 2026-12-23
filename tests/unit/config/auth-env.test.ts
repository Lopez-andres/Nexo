import { describe, expect, it } from "vitest";

import { ConfigurationError, isLoopbackHost, readAuthMode, requireGoogleAuthConfiguration } from "@/config/env";

const env = {
  GOOGLE_CLIENT_ID: "id-ficticio", GOOGLE_CLIENT_SECRET: "secreto-ficticio-de-google",
  BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "https://nexo.example/", AUTH_ALLOWED_EMAILS: " Ana@Example.com, luis@example.com ",
};

describe("configuración del acceso (NEXO-AUTH-001 y 003)", () => {
  it("sin AUTH_MODE, o con un valor desconocido, no hay acceso", () => {
    expect(readAuthMode({ AUTH_MODE: " Google " })).toBe("google");
    expect(readAuthMode({ AUTH_MODE: "local" })).toBe("local");
    for (const value of [undefined, "", "none", "off"]) expect(() => readAuthMode({ AUTH_MODE: value })).toThrow(ConfigurationError);
  });

  it("lee la configuración y normaliza el origen y los correos", () => {
    expect(requireGoogleAuthConfiguration(env)).toMatchObject({ baseURL: "https://nexo.example", allowedEmails: new Set(["ana@example.com", "luis@example.com"]) });
    expect(requireGoogleAuthConfiguration({ ...env, AUTH_ALLOWED_EMAILS: "*" }).allowedEmails).toBe("any");
    expect(requireGoogleAuthConfiguration({ ...env, BETTER_AUTH_URL: "http://localhost:3000" }).baseURL).toBe("http://localhost:3000");
  });

  it.each(Object.keys(env))("falta %s: el error la nombra", (variable) => {
    expect(() => requireGoogleAuthConfiguration({ ...env, [variable]: " " })).toThrow(new RegExp(`Falta la variable de entorno ${variable}`));
  });

  it.each([
    ["BETTER_AUTH_SECRET", "corto-y-privado"],
    ["BETTER_AUTH_URL", "http://nexo.example"],
    ["BETTER_AUTH_URL", "https://nexo.example/ruta"],
    ["BETTER_AUTH_URL", "nexo.example"],
    ["AUTH_ALLOWED_EMAILS", "ana@example.com,*"],
    ["AUTH_ALLOWED_EMAILS", "*@example.com"],
    ["AUTH_ALLOWED_EMAILS", ","],
  ])("rechaza %s=%s sin repetir su valor", (variable, value) => {
    try {
      requireGoogleAuthConfiguration({ ...env, [variable]: value });
      expect.unreachable("debería fallar");
    } catch (error) {
      expect(error).toMatchObject({ variable, issue: "invalid" });
      if (value.length > 5) expect((error as Error).message).not.toContain(value);
    }
  });

  it("NEXO-AUTH-002: reconoce solo los nombres de este equipo", () => {
    for (const host of ["localhost", "localhost:3000", "app.localhost:3000", "127.0.0.1:3000", "[::1]:3000"]) expect(isLoopbackHost(host), host).toBe(true);
    for (const host of ["", "nexo.example", "localhost.nexo.example", "127.0.0.1.nexo.example", "localhost@nexo.example", "192.168.1.4:3000", "0.0.0.0"]) expect(isLoopbackHost(host), host).toBe(false);
  });
});
