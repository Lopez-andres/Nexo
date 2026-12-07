import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/health/route";

describe("GET /api/health con base de datos real", () => {
  it("NEXO-FOUNDATION-002: responde ok y la base aparece disponible, sin revelar la URL", async () => {
    const response = await GET();
    const text = await response.text();
    const body = JSON.parse(text);

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ status: "ok", service: "nexo", checks: { database: "up" } });
    expect(text).not.toContain("postgresql://");
    expect(text).not.toContain(process.env.DATABASE_URL ?? "<sin-url>");
  });
});
