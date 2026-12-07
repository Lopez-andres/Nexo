import { describe, expect, it } from "vitest";

import { ValidationError } from "@/domain/errors";
import { toSecretReference } from "@/domain/provider-connection";
import { FIRST_VERSION_NUMBER, nextVersionNumber } from "@/domain/prompt-version";
import { normalizeEmail } from "@/domain/user";

describe("PromptVersion", () => {
  it("empieza en 1 y avanza de uno en uno", () => {
    expect(nextVersionNumber(null)).toBe(FIRST_VERSION_NUMBER);
    expect(FIRST_VERSION_NUMBER).toBe(1);
    expect(nextVersionNumber(1)).toBe(2);
    expect(nextVersionNumber(41)).toBe(42);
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
