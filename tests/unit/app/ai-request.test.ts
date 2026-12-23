import { afterEach, describe, expect, it, vi } from "vitest";

import { callAi } from "@/app/_components/ai-call";
import { SESSION_EXPIRED_MESSAGE } from "@/app/_components/session-expired";
import { handleAiRequest, MAX_AI_REQUEST_LENGTH, type AiRequestDependencies } from "@/app/api/ai/handle-ai-request";
import { UnauthenticatedError } from "@/domain/errors";

const deps = () => {
  const adjust = vi.fn(async () => ({ sourceRevision: 1, data: { content: "Nuevo", changeSummary: "s" } }));
  const analyze = vi.fn(async () => ({ ok: "skill" }));
  const services = {
    authorize: vi.fn(async (): Promise<unknown> => undefined),
    analysis: vi.fn(() => { throw new Error("sin configurar"); }),
    improvement: vi.fn(() => ({ adjust })),
    skills: vi.fn(() => ({ analyze })),
  };
  return { services: services as unknown as AiRequestDependencies, spies: services, adjust, analyze };
};

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/ai", {
    method: "POST",
    headers: { host: "localhost:3000", origin: "http://localhost:3000", "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("ruta de IA", () => {
  const adjustment = { call: "prompts.improve", input: { projectId: "p1", action: "adjust", instruction: "Más corto" } };

  it("reparte cada llamada a su handler y no deja copia en caché", async () => {
    const { services, adjust, analyze } = deps();
    const response = await handleAiRequest(request(adjustment), services);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, data: { sourceRevision: 1, data: { content: "Nuevo", changeSummary: "s" } } });
    expect(adjust).toHaveBeenCalledWith("p1", "Más corto");
    const skill = await handleAiRequest(request({ call: "skills", input: { action: "analyze", idea: "Idea", target: "codex" } }), services);
    expect(await skill.json()).toEqual({ ok: true, data: { ok: "skill" } });
    expect(analyze).toHaveBeenCalledWith("Idea", "codex", "");
  });

  it("un fallo interno llega como aviso, sin detalles", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleAiRequest(request({ call: "prompts.analyze", input: { projectId: "p1" } }), deps().services);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: false, kind: "failure" });
    expect(log.mock.calls.flat().join(" ")).not.toContain("sin configurar");
  });

  it.each([
    ["otro sitio", { origin: "https://otro.example" }, 403],
    ["un origen opaco", { origin: "null" }, 403],
    ["otro puerto", { origin: "http://localhost:4000" }, 403],
    ["un formulario", { "content-type": "text/plain" }, 415],
    ["un cuerpo enorme declarado", { "content-length": String(MAX_AI_REQUEST_LENGTH + 1) }, 413],
  ])("rechaza %s sin tocar la IA", async (_label, headers, status) => {
    const { services, spies } = deps();
    expect((await handleAiRequest(request(adjustment, headers), services)).status).toBe(status);
    for (const spy of Object.values(spies)) expect(spy).not.toHaveBeenCalled();
  });

  it("sin origen no responde, y detrás de un proxy usa el dominio público", async () => {
    const { services } = deps();
    const bare = new Request("http://localhost:3000/api/ai", { method: "POST", headers: { host: "localhost:3000", "content-type": "application/json" }, body: "{}" });
    expect((await handleAiRequest(bare, services)).status).toBe(403);
    const proxied = request(adjustment, { host: "interno:3000", "x-forwarded-host": "nexo.example", origin: "https://nexo.example" });
    expect((await handleAiRequest(proxied, services)).status).toBe(200);
  });

  it("NEXO-AUTH-006: sin sesión responde 401 y no toca la IA, tampoco para skills", async () => {
    for (const body of [adjustment, { call: "prompts.analyze", input: { projectId: "p1" } }, { call: "skills", input: { action: "analyze", idea: "Idea", target: "codex" } }]) {
      const { services, spies } = deps();
      spies.authorize.mockRejectedValueOnce(new UnauthenticatedError());
      const response = await handleAiRequest(request(body), services);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ ok: false, kind: "failure", message: SESSION_EXPIRED_MESSAGE });
      for (const spy of [spies.analysis, spies.improvement, spies.skills]) expect(spy).not.toHaveBeenCalled();
    }
  });

  it("si no puede comprobar el acceso, no deja pasar ni muestra el motivo", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { services, spies } = deps();
    spies.authorize.mockRejectedValueOnce(new Error("postgresql://usuario:clave@base"));
    const response = await handleAiRequest(request(adjustment), services);
    expect(response.status).toBe(503);
    expect(spies.improvement).not.toHaveBeenCalled();
    expect(log.mock.calls.flat().join(" ") + await response.text()).not.toContain("clave");
  });

  it.each([["JSON roto", "{"], ["una lista", "[]"], ["sin datos", { call: "skills" }], ["otra llamada", { call: "borrar", input: {} }]])("rechaza %s", async (_label, body) => {
    expect((await handleAiRequest(request(body), deps().services)).status).toBe(400);
  });

  it("rechaza un cuerpo demasiado largo aunque no lo declare", async () => {
    expect((await handleAiRequest(request({ call: "skills", input: { idea: "x".repeat(MAX_AI_REQUEST_LENGTH) } }), deps().services)).status).toBe(413);
  });
});

describe("llamada desde el navegador", () => {
  it("devuelve el resultado y lanza un error si la ruta no responde bien", async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await callAi("skills", { action: "analyze" })).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith("/api/ai", expect.objectContaining({ method: "POST", body: JSON.stringify({ call: "skills", input: { action: "analyze" } }) }));
    fetchMock.mockResolvedValueOnce(new Response("", { status: 500 }));
    await expect(callAi("skills", {})).rejects.toThrow("ai_call_500");
    fetchMock.mockResolvedValueOnce(Response.json({ ok: false, message: SESSION_EXPIRED_MESSAGE }, { status: 401 }));
    expect(await callAi("skills", {})).toEqual({ ok: false, message: SESSION_EXPIRED_MESSAGE });
  });
});
