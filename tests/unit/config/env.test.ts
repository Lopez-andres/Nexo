import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ConfigurationError,
  getDatabaseConfigurationStatus,
  requireDatabaseUrl,
} from "@/config/env";

const SECRET = "S3cr3t-NoDebeAparecer";

describe("Configuración de entorno (NEXO-FOUNDATION-006)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("falla con un error accionable si falta DATABASE_URL", () => {
    try {
      requireDatabaseUrl({});
      expect.unreachable("debería fallar");
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigurationError);
      const configError = error as ConfigurationError;
      expect(configError.variable).toBe("DATABASE_URL");
      expect(configError.issue).toBe("missing");
      expect(configError.message).toContain("DATABASE_URL");
      expect(configError.message).toContain(".env.example");
    }
  });

  it("trata un valor vacío o solo espacios como ausente", () => {
    expect(() => requireDatabaseUrl({ DATABASE_URL: "   " })).toThrow(/Falta la variable/);
  });

  it("rechaza una URL inválida sin revelar ni registrar su valor", () => {
    const logs = [
      vi.spyOn(console, "log"),
      vi.spyOn(console, "error"),
      vi.spyOn(console, "warn"),
      vi.spyOn(console, "info"),
    ];
    const value = `mysql://admin:${SECRET}@db.example.com/nexo`;

    try {
      requireDatabaseUrl({ DATABASE_URL: value });
      expect.unreachable("debería fallar");
    } catch (error) {
      const configError = error as ConfigurationError;
      expect(configError.issue).toBe("invalid");
      expect(configError.message).not.toContain(SECRET);
      expect(configError.message).not.toContain(value);
      expect(JSON.stringify(configError)).not.toContain(SECRET);
    }

    for (const spy of logs) expect(spy).not.toHaveBeenCalled();
  });

  it("acepta URLs postgres:// y postgresql://", () => {
    expect(requireDatabaseUrl({ DATABASE_URL: "postgresql://u@localhost:5432/nexo" })).toContain(
      "localhost",
    );
    expect(requireDatabaseUrl({ DATABASE_URL: "postgres://u@localhost/nexo" })).toContain("u@");
  });

  it("informa del estado sin exponer el valor", () => {
    expect(getDatabaseConfigurationStatus({})).toBe("missing");
    expect(getDatabaseConfigurationStatus({ DATABASE_URL: "no-es-url" })).toBe("invalid");
    expect(getDatabaseConfigurationStatus({ DATABASE_URL: "postgresql://u@h/db" })).toBe(
      "configured",
    );
  });
});

describe("Proveedor de IA (ADR-007)", () => {
  it("usa la API de Anthropic por defecto y Claude Code solo si se pide", async () => {
    const { readAiBackend } = await import("@/config/env");
    expect(readAiBackend({})).toBe("anthropic");
    expect(readAiBackend({ AI_PROVIDER: " Anthropic " })).toBe("anthropic");
    expect(readAiBackend({ AI_PROVIDER: "claude-code" })).toBe("claude-code");
    expect(() => readAiBackend({ AI_PROVIDER: "otro" })).toThrow(/AI_PROVIDER/);
  });

  it("lee el ejecutable y el modelo de Claude Code", async () => {
    const { requireClaudeCodeConfiguration } = await import("@/config/env");
    expect(requireClaudeCodeConfiguration({})).toEqual({ bin: "claude", model: null });
    expect(requireClaudeCodeConfiguration({ CLAUDE_CODE_BIN: "/x/claude", CLAUDE_CODE_MODEL: "claude-opus-5-5" })).toEqual({ bin: "/x/claude", model: "claude-opus-5-5" });
    expect(() => requireClaudeCodeConfiguration({ CLAUDE_CODE_MODEL: "a b" })).toThrow(/CLAUDE_CODE_MODEL/);
  });
});
