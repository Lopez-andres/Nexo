import { afterEach, describe, expect, it, vi } from "vitest";

import { isAuthRoute } from "@/app/api/auth/[...path]/auth-routes";
import { onBeforeSignOut, saveBeforeSignOut } from "@/app/_components/before-sign-out";
import { SESSION_EXPIRED_MESSAGE } from "@/app/_components/session-expired";
import { loginErrorMessage, safeDestination } from "@/app/login/login-state";
import { handlePreviewDraft } from "@/app/prompts/draft-handlers";
import { handleCreateProject, handleSaveText } from "@/app/prompts/handlers";
import { UnauthenticatedError } from "@/domain/errors";

afterEach(() => { vi.restoreAllMocks(); });

describe("entrada (SPEC-AUTH-001)", () => {
  it("NEXO-AUTH-004: después de entrar solo se llega a pantallas de Nexo", () => {
    const prompt = "/prompts/00000000-0000-4000-8000-000000000001";
    for (const path of ["/prompts", "/skills", prompt]) expect(safeDestination(path)).toBe(path);
    for (const path of [undefined, ["/skills"], "", "https://otro.example", "//otro.example", "/\\otro.example", "/prompts/../api", "/login", "/skills?x=1", "javascript:alert(1)"]) {
      expect(safeDestination(path)).toBe("/prompts");
    }
  });

  it("explica por qué no se pudo entrar sin mostrar el código recibido", () => {
    expect(loginErrorMessage(undefined)).toBeNull();
    expect(loginErrorMessage("email_not_allowed")).toContain("no tiene acceso");
    expect(loginErrorMessage("access_denied")).toContain("Cancelaste");
    for (const code of ["<script>", "constructor", "invalid_code"]) expect(loginErrorMessage(code)).toBe("No se pudo iniciar sesión con Google. Inténtalo de nuevo.");
  });

  it("NEXO-AUTH-005: solo existen las tres rutas que Nexo usa", () => {
    for (const route of [["POST", "/api/auth/sign-in/social"], ["GET", "/api/auth/callback/google"], ["POST", "/api/auth/sign-out"]] as const) expect(isAuthRoute(route[0], route[1])).toBe(true);
    for (const route of [["POST", "/api/auth/sign-up/email"], ["POST", "/api/auth/update-user"], ["GET", "/api/auth/get-session"], ["POST", "/api/auth/link-social"], ["GET", "/api/auth/sign-out"], ["GET", "/api/auth/sign-in/social/"]] as const) {
      expect(isAuthRoute(route[0], route[1]), route.join(" ")).toBe(false);
    }
  });
});

describe("sesión terminada (NEXO-AUTH-008)", () => {
  it("guardar, crear y responder avisan de que hay que volver a entrar", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const expired = async () => { throw new UnauthenticatedError(); };
    const service = () => ({ createProject: expired, saveText: expired, preview: expired }) as never;
    const owner = () => ({ getCurrentOwnerId: expired });
    const failure = { ok: false, message: SESSION_EXPIRED_MESSAGE };
    expect(await handleCreateProject({ service, owner }, { baseText: "Texto" })).toMatchObject(failure);
    expect(await handleSaveText({ service }, { projectId: "p", content: "Texto", source: "manual", expectedRevision: 1 })).toMatchObject(failure);
    expect(await handlePreviewDraft(service, { projectId: "p", analysisId: "a" })).toMatchObject(failure);
    expect(log).not.toHaveBeenCalled();
  });

  it("antes de salir guarda lo pendiente y dice si algo quedó sin guardar", async () => {
    expect(await saveBeforeSignOut()).toBe(true);
    const save = vi.fn(async () => true);
    onBeforeSignOut(save);
    expect(await saveBeforeSignOut()).toBe(true);
    save.mockResolvedValueOnce(false);
    expect(await saveBeforeSignOut()).toBe(false);
    save.mockRejectedValueOnce(new Error("red"));
    expect(await saveBeforeSignOut()).toBe(false);
  });
});
