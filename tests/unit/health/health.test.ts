import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/health/route";
import { buildHealthReport, type HealthDependencies } from "@/health/health";

const SECRET = "p4ssw0rd-NoDebeAparecer";
const FIXED_NOW = new Date("2026-11-14T12:00:00.000Z");

function deps(overrides: Partial<HealthDependencies>): HealthDependencies {
  return {
    databaseConfiguration: () => "configured",
    pingDatabase: async () => {},
    now: () => FIXED_NOW,
    timeoutMs: 50,
    ...overrides,
  };
}

describe("Comprobación de salud (NEXO-FOUNDATION-002)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("informa ok cuando la base responde", async () => {
    expect(await buildHealthReport(deps({}))).toEqual({
      status: "ok",
      service: "nexo",
      timestamp: FIXED_NOW.toISOString(),
      checks: { database: "up" },
    });
  });

  it("distingue base no configurada de base mal configurada sin intentar conectar", async () => {
    const ping = vi.fn(async () => {});
    expect(
      (await buildHealthReport(deps({ databaseConfiguration: () => "missing", pingDatabase: ping })))
        .checks.database,
    ).toBe("not_configured");
    expect(
      (await buildHealthReport(deps({ databaseConfiguration: () => "invalid", pingDatabase: ping })))
        .checks.database,
    ).toBe("misconfigured");
    expect(ping).not.toHaveBeenCalled();
  });

  it("marca la base como caída sin filtrar el mensaje del driver", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const report = await buildHealthReport(
      deps({
        pingDatabase: async () => {
          throw new Error(`connect failed for postgresql://nexo:${SECRET}@db:5432/nexo`);
        },
      }),
    );

    expect(report).toMatchObject({ status: "degraded", checks: { database: "down" } });
    expect(JSON.stringify(report)).not.toContain(SECRET);
    for (const call of errorSpy.mock.calls) expect(call.join(" ")).not.toContain(SECRET);
  });

  it("marca la base como caída si no responde a tiempo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const report = await buildHealthReport(
      deps({ pingDatabase: () => new Promise<void>(() => {}), timeoutMs: 20 }),
    );
    expect(report.checks.database).toBe("down");
  });
});

describe("GET /api/health", () => {
  let saved: string | undefined;

  beforeEach(() => {
    saved = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
  });

  afterEach(() => {
    if (saved === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = saved;
  });

  it("responde 200 sin credenciales e indica que la base no está configurada", async () => {
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toMatchObject({ service: "nexo", checks: { database: "not_configured" } });
  });

  it("no revela el valor de una configuración inválida", async () => {
    process.env.DATABASE_URL = `mysql://admin:${SECRET}@db/nexo`;
    const response = await GET();
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).toContain("misconfigured");
    expect(text).not.toContain(SECRET);
  });
});
