import { describe, expect, it } from "vitest";

import { ValidationError } from "@/domain/errors";
import { toSecretReference } from "@/domain/provider-connection";
import { MAX_PROMPT_TEXT_LENGTH, validatePromptTextUpdate } from "@/domain/prompt-text";
import { normalizeEmail } from "@/domain/user";

describe("Texto vigente", () => {
  const update = { projectId: "p", content: "Texto", source: "manual" as const };

  it("conserva el contenido exacto y admite solo orígenes conocidos", () => {
    const content = "  Rol: analista 🧭\n\n\tTarea  ";
    expect(validatePromptTextUpdate({ ...update, content }).content).toBe(content);
    expect(() => validatePromptTextUpdate({ ...update, source: "imported" as never })).toThrow(ValidationError);
  });

  it("rechaza un texto vacío o de más de 60.000 caracteres", () => {
    expect(() => validatePromptTextUpdate({ ...update, content: " \n " })).toThrow(ValidationError);
    expect(() => validatePromptTextUpdate({ ...update, content: "\u0000" })).toThrow(ValidationError);
    expect(validatePromptTextUpdate({ ...update, content: "x".repeat(MAX_PROMPT_TEXT_LENGTH) }).content).toHaveLength(MAX_PROMPT_TEXT_LENGTH);
    expect(() => validatePromptTextUpdate({ ...update, content: "x".repeat(MAX_PROMPT_TEXT_LENGTH + 1) })).toThrow(/como máximo/);
  });

  it("quita solo lo que PostgreSQL no puede guardar", () => {
    expect(validatePromptTextUpdate({ ...update, content: "a\u0000b\uD83Dc 🧩" }).content).toBe("ab\uFFFDc 🧩");
  });
});

describe("User", () => {
  it("normaliza el correo", () => {
    expect(normalizeEmail("  Ana@Example.COM ")).toBe("ana@example.com");
  });

  it.each(["", "sin-arroba", "a@b", "a b@c.com"])("rechaza el correo %j", (email) => {
    expect(() => normalizeEmail(email)).toThrow(ValidationError);
  });
});

describe("ProviderConnection.secretReference", () => {
  it("acepta una referencia opaca a un almacén de secretos", () => {
    expect(toSecretReference("vault://users/123/providers/anthropic")).toBe(
      "vault://users/123/providers/anthropic",
    );
  });

  it.each(["sk-ant-api03-EXAMPLE", "sk-proj-EXAMPLE", "AIzaEXAMPLE", "   "])(
    "rechaza %j sin repetir el valor en el error",
    (value) => {
      try {
        toSecretReference(value);
        expect.unreachable("debería rechazar el valor");
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        if (value.trim()) expect((error as Error).message).not.toContain(value);
      }
    },
  );
});
