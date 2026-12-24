import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  CLAUDE_CODE_MESSAGES, ClaudeCodeError, buildClaudeCodeArgs, buildClaudeCodeEnv, interpretClaudeCodeOutput, runClaudeCode,
} from "@/infrastructure/ai/claude-code-runner";

/** ADR-007 / NEXO-AI-011 a 013: el CLI local se ejecuta aislado y sus fallos se traducen sin filtrar contenido. */

const success = (extra: Record<string, unknown> = {}) => JSON.stringify({
  type: "result", subtype: "success", is_error: false, result: "{\"ok\":true}", structured_output: { ok: true },
  stop_reason: "end_turn", modelUsage: { "claude-sonnet-5-6": { outputTokens: 3 } }, ...extra,
});

describe("argumentos y entorno del subproceso (NEXO-AI-012)", () => {
  it("no da herramientas, personalizaciones ni sesión persistente, y no pasa el texto como argumento", () => {
    const args = buildClaudeCodeArgs({ instructions: "sistema", input: "TEXTO DEL USUARIO", schema: { type: "object" } }, "sonnet", "/tmp/sp.txt");
    expect(args).toEqual(expect.arrayContaining(["-p", "--safe-mode", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence"]));
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args[args.indexOf("--output-format") + 1]).toBe("json");
    expect(args[args.indexOf("--system-prompt-file") + 1]).toBe("/tmp/sp.txt");
    expect(args[args.indexOf("--model") + 1]).toBe("sonnet");
    expect(JSON.parse(args[args.indexOf("--json-schema") + 1]!)).toEqual({ type: "object" });
    expect(args.join(" ")).not.toContain("TEXTO DEL USUARIO");
    expect(args.join(" ")).not.toContain("sistema");
  });

  it("omite modelo y esquema cuando no se piden", () => {
    const args = buildClaudeCodeArgs({ instructions: "i", input: "x" }, null, "/tmp/sp.txt");
    expect(args).not.toContain("--model");
    expect(args).not.toContain("--json-schema");
  });

  it("quita las credenciales de API y las marcas de sesión anidada", () => {
    const env = buildClaudeCodeEnv({
      PATH: "/usr/bin", HOME: "/home/x", ANTHROPIC_API_KEY: "sk-ant-api03-EXAMPLE", ANTHROPIC_AUTH_TOKEN: "t", ANTHROPIC_BASE_URL: "http://x",
      CLAUDECODE: "1", CLAUDE_CODE_ENTRYPOINT: "cli", CLAUDE_CODE_SSE_PORT: "1", UNDEFINED: undefined,
    });
    expect(env).toEqual({ PATH: "/usr/bin", HOME: "/home/x" });
  });
});

describe("interpretación de la salida (NEXO-AI-013)", () => {
  it("devuelve el objeto estructurado, el texto y el modelo", () => {
    expect(interpretClaudeCodeOutput(success(), 0, "")).toEqual({ text: "{\"ok\":true}", structured: { ok: true }, model: "claude-sonnet-5-6" });
  });

  it("registra el modelo que escribió la respuesta, no el auxiliar", () => {
    const modelUsage = { "claude-haiku-5-5": { outputTokens: 24 }, "claude-sonnet-5-6": { outputTokens: 904 } };
    expect(interpretClaudeCodeOutput(success({ modelUsage }), 0, "").model).toBe("claude-sonnet-5-6");
  });

  it.each([
    ["sin sesión en stderr", "", 1, "Error: Not logged in. Please run /login", "configuration"],
    ["límite de uso en stderr", "", 1, "Claude usage limit reached", "usage_limit"],
    ["salida que no es JSON con código 0", "hola", 0, "", "invalid_response"],
    ["proceso caído", "", 1, "boom", "unavailable"],
    ["HTTP 401", JSON.stringify({ subtype: "success", is_error: true, api_error_status: 401, result: "x" }), 1, "", "configuration"],
    ["HTTP 429", JSON.stringify({ subtype: "success", is_error: true, api_error_status: 429, result: "x" }), 1, "", "usage_limit"],
    ["esquema no cumplido", JSON.stringify({ subtype: "error_max_structured_output_retries", is_error: true }), 1, "", "invalid_response"],
    ["error genérico", JSON.stringify({ subtype: "error_during_execution", is_error: true }), 1, "", "unavailable"],
    ["respuesta cortada", success({ stop_reason: "max_tokens" }), 0, "", "output_limit"],
  ])("%s → %s", (_label, stdout, code, stderr, kind) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    let caught: unknown;
    try { interpretClaudeCodeOutput(stdout as string, code as number, stderr as string); } catch (error) { caught = error; }
    expect(caught).toBeInstanceOf(ClaudeCodeError);
    expect((caught as ClaudeCodeError).kind).toBe(kind);
    // El registro nunca incluye la salida del CLI.
    for (const call of log.mock.calls) expect(String(call[0])).not.toMatch(/boom|Not logged in|usage limit reached|hola/);
    log.mockRestore();
  });
});

describe("ejecución con un CLI simulado", () => {
  let dir: string;
  let fakeBin: string;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "nexo-fake-claude-"));
    fakeBin = path.join(dir, "claude");
    // Guarda lo que recibió y responde como el CLI real.
    await writeFile(fakeBin, `#!/usr/bin/env node
const fs = require("node:fs");
let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  const args = process.argv.slice(2);
  const sp = args[args.indexOf("--system-prompt-file") + 1];
  fs.writeFileSync(process.env.NEXO_FAKE_LOG, JSON.stringify({ input, args, cwd: process.cwd(), system: fs.readFileSync(sp, "utf8"),
    apiKey: process.env.ANTHROPIC_API_KEY ?? null, nested: process.env.CLAUDECODE ?? null }));
  if (process.env.NEXO_FAKE_MODE === "slow") return setTimeout(() => {}, 10000);
  process.stdout.write(${JSON.stringify(success())});
});
`);
    await chmod(fakeBin, 0o755);
  });
  afterAll(async () => { await rm(dir, { recursive: true, force: true }); });

  it("envía el texto por stdin, desde una carpeta temporal vacía y sin credenciales de API", async () => {
    const log = path.join(dir, "log.json");
    const result = await runClaudeCode(
      { instructions: "INSTRUCCIONES", input: "prompt del usuario", schema: { type: "object" } },
      { bin: fakeBin, model: "opus", env: { ...process.env, NEXO_FAKE_LOG: log, ANTHROPIC_API_KEY: "sk-ant-api03-EXAMPLE", CLAUDECODE: "1" } },
    );
    expect(result.structured).toEqual({ ok: true });
    const seen = JSON.parse(await readFile(log, "utf8"));
    expect(seen.input).toBe("prompt del usuario");
    expect(seen.system).toBe("INSTRUCCIONES");
    expect(seen.apiKey).toBeNull();
    expect(seen.nested).toBeNull();
    expect(seen.cwd).toContain("nexo-claude-");
    expect(seen.args).toContain("--safe-mode");
  });

  it("un ejecutable inexistente es un error de configuración accionable", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(runClaudeCode({ instructions: "i", input: "x" }, { bin: path.join(dir, "no-existe"), model: null }))
      .rejects.toMatchObject({ kind: "configuration", message: CLAUDE_CODE_MESSAGES.missingBinary });
    log.mockRestore();
  });

  it("corta por tiempo límite", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(runClaudeCode({ instructions: "i", input: "x" }, {
      bin: fakeBin, model: null, timeoutMs: 300, env: { ...process.env, NEXO_FAKE_LOG: path.join(dir, "slow.json"), NEXO_FAKE_MODE: "slow" },
    })).rejects.toMatchObject({ kind: "unavailable" });
    log.mockRestore();
  });
});
