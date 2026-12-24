import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * Ejecuta el CLI local de Claude Code en modo no interactivo (ADR-007).
 *
 * Solo para uso personal: usa la sesión de Claude ya iniciada en el equipo.
 * El subproceso no recibe credenciales de API, no tiene herramientas ni
 * personalizaciones, y recibe el texto del usuario por la entrada estándar.
 * Nunca se registra el contenido ni la salida del CLI (NEXO-AI-010/013).
 */

export type ClaudeCodeFailure = "configuration" | "unavailable" | "usage_limit" | "invalid_response" | "output_limit";

export class ClaudeCodeError extends Error {
  constructor(readonly kind: ClaudeCodeFailure, message: string) {
    super(message);
    this.name = "ClaudeCodeError";
  }
}

export interface ClaudeCodeRequest {
  readonly instructions: string;
  readonly input: string;
  readonly schema?: Readonly<Record<string, unknown>>;
}

export interface ClaudeCodeResult {
  /** Texto final de la respuesta. */
  readonly text: string;
  /** Objeto validado contra el esquema, si se pidió. */
  readonly structured: unknown;
  /** Modelo que respondió, según el CLI. */
  readonly model: string | null;
}

export interface ClaudeCodeOptions {
  readonly bin: string;
  /** Alias o id de modelo; `null` usa el predeterminado del CLI. */
  readonly model: string | null;
  readonly timeoutMs?: number;
  /** Entorno base; por defecto el del proceso. */
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/** Variables que no deben llegar al subproceso: forzarían la API o lo marcarían como anidado. */
export const STRIPPED_ENV_VARIABLES = [
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_BASE_URL",
  "CLAUDECODE",
  "CLAUDE_CODE_ENTRYPOINT",
  "CLAUDE_CODE_SSE_PORT",
] as const;

const DEFAULT_TIMEOUT_MS = 300_000;
const MAX_STDOUT_BYTES = 8 * 1024 * 1024;

export const CLAUDE_CODE_MESSAGES = {
  missingBinary: "No se encontró el comando de Claude Code. Instálalo o define CLAUDE_CODE_BIN en el .env del servidor (revisa la configuración).",
  notSignedIn: "Claude Code no tiene sesión iniciada en este equipo. Ejecuta `claude` en una terminal e inicia sesión (revisa la configuración).",
  unavailable: "El proveedor de IA no está disponible en este momento.",
  usageLimit: "Se alcanzó el límite de uso de tu plan de Claude. Inténtalo de nuevo más tarde.",
  invalid: "El proveedor devolvió una respuesta que no se puede interpretar.",
  outputLimit: "La respuesta solicitada supera la longitud máxima de salida.",
} as const;

function logFailure(kind: string, detail: string): void {
  console.error(`[ai] Claude Code local falló (${kind}; ${detail}).`);
}

export function buildClaudeCodeArgs(request: ClaudeCodeRequest, model: string | null, systemPromptFile: string): string[] {
  const args = [
    "-p",
    "--output-format", "json",
    "--tools", "",
    "--safe-mode",
    "--strict-mcp-config",
    "--disable-slash-commands",
    "--no-session-persistence",
    "--system-prompt-file", systemPromptFile,
  ];
  if (request.schema) args.push("--json-schema", JSON.stringify(request.schema));
  if (model) args.push("--model", model);
  return args;
}

export function buildClaudeCodeEnv(base: Readonly<Record<string, string | undefined>>): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(base)) {
    if (value === undefined || (STRIPPED_ENV_VARIABLES as readonly string[]).includes(key)) continue;
    env[key] = value;
  }
  return env;
}

interface CliOutput {
  readonly type?: unknown;
  readonly subtype?: unknown;
  readonly is_error?: unknown;
  readonly result?: unknown;
  readonly structured_output?: unknown;
  readonly stop_reason?: unknown;
  readonly api_error_status?: unknown;
  readonly modelUsage?: unknown;
}

const SIGN_IN_HINT = /not logged in|log ?in|login|authenticat|credential|oauth/i;
const LIMIT_HINT = /usage limit|rate limit|limit (reached|resets)|out of (extra )?usage/i;

/** El CLI puede usar además un modelo auxiliar: respondió el que más escribió. */
function mainModel(modelUsage: unknown): string | null {
  if (!modelUsage || typeof modelUsage !== "object") return null;
  const written = (usage: unknown) => Number((usage as { outputTokens?: unknown } | null)?.outputTokens) || 0;
  return Object.entries(modelUsage).sort(([, a], [, b]) => written(b) - written(a))[0]?.[0] ?? null;
}

/** Traduce la salida JSON del CLI. Exportado para las pruebas. */
export function interpretClaudeCodeOutput(stdout: string, exitCode: number | null, stderr: string): ClaudeCodeResult {
  let output: CliOutput | null = null;
  try {
    const parsed: unknown = JSON.parse(stdout.trim());
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) output = parsed as CliOutput;
  } catch {
    output = null;
  }

  if (!output) {
    if (SIGN_IN_HINT.test(stderr) || SIGN_IN_HINT.test(stdout)) {
      logFailure("configuration", `sin sesión; código ${exitCode ?? "?"}`);
      throw new ClaudeCodeError("configuration", CLAUDE_CODE_MESSAGES.notSignedIn);
    }
    if (LIMIT_HINT.test(stderr) || LIMIT_HINT.test(stdout)) {
      logFailure("usage_limit", `código ${exitCode ?? "?"}`);
      throw new ClaudeCodeError("usage_limit", CLAUDE_CODE_MESSAGES.usageLimit);
    }
    logFailure(exitCode === 0 ? "invalid_response" : "unavailable", `salida no JSON; código ${exitCode ?? "?"}`);
    throw exitCode === 0
      ? new ClaudeCodeError("invalid_response", CLAUDE_CODE_MESSAGES.invalid)
      : new ClaudeCodeError("unavailable", CLAUDE_CODE_MESSAGES.unavailable);
  }

  const resultText = typeof output.result === "string" ? output.result : "";
  if (output.is_error === true || output.subtype !== "success") {
    const status = typeof output.api_error_status === "number" ? output.api_error_status : null;
    const subtype = typeof output.subtype === "string" ? output.subtype : "desconocido";
    if (status === 401 || status === 403 || SIGN_IN_HINT.test(resultText)) {
      logFailure("configuration", `${subtype}; HTTP ${status ?? "?"}`);
      throw new ClaudeCodeError("configuration", CLAUDE_CODE_MESSAGES.notSignedIn);
    }
    if (status === 429 || LIMIT_HINT.test(resultText)) {
      logFailure("usage_limit", `${subtype}; HTTP ${status ?? "?"}`);
      throw new ClaudeCodeError("usage_limit", CLAUDE_CODE_MESSAGES.usageLimit);
    }
    if (subtype.includes("structured_output")) {
      logFailure("invalid_response", subtype);
      throw new ClaudeCodeError("invalid_response", CLAUDE_CODE_MESSAGES.invalid);
    }
    logFailure("unavailable", `${subtype}; HTTP ${status ?? "?"}`);
    throw new ClaudeCodeError("unavailable", CLAUDE_CODE_MESSAGES.unavailable);
  }
  if (output.stop_reason === "max_tokens") {
    logFailure("output_limit", "stop_reason max_tokens");
    throw new ClaudeCodeError("output_limit", CLAUDE_CODE_MESSAGES.outputLimit);
  }

  return { text: resultText, structured: output.structured_output, model: mainModel(output.modelUsage) };
}

export async function runClaudeCode(request: ClaudeCodeRequest, options: ClaudeCodeOptions): Promise<ClaudeCodeResult> {
  // Carpeta temporal vacía: el CLI no encuentra CLAUDE.md ni archivos del proyecto.
  const workdir = await mkdtemp(path.join(tmpdir(), "nexo-claude-"));
  try {
    const systemPromptFile = path.join(workdir, "system-prompt.txt");
    await writeFile(systemPromptFile, request.instructions, { encoding: "utf8", mode: 0o600 });
    const args = buildClaudeCodeArgs(request, options.model, systemPromptFile);

    const { stdout, stderr, exitCode } = await new Promise<{ stdout: string; stderr: string; exitCode: number | null }>((resolve, reject) => {
      const child = spawn(options.bin, args, {
        cwd: workdir,
        env: buildClaudeCodeEnv(options.env ?? process.env) as NodeJS.ProcessEnv,
        stdio: ["pipe", "pipe", "pipe"],
      });
      const out: Buffer[] = [];
      const err: Buffer[] = [];
      let outBytes = 0;
      let settled = false;
      const finish = (action: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        action();
      };
      const timer = setTimeout(() => {
        child.kill("SIGTERM");
        finish(() => {
          logFailure("unavailable", "tiempo límite");
          reject(new ClaudeCodeError("unavailable", CLAUDE_CODE_MESSAGES.unavailable));
        });
      }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);

      child.on("error", (error: NodeJS.ErrnoException) => finish(() => {
        if (error.code === "ENOENT" || error.code === "EACCES") {
          logFailure("configuration", `ejecutable no disponible (${error.code})`);
          reject(new ClaudeCodeError("configuration", CLAUDE_CODE_MESSAGES.missingBinary));
          return;
        }
        logFailure("unavailable", error.code ?? error.name);
        reject(new ClaudeCodeError("unavailable", CLAUDE_CODE_MESSAGES.unavailable));
      }));
      child.stdout.on("data", (chunk: Buffer) => {
        outBytes += chunk.length;
        if (outBytes > MAX_STDOUT_BYTES) {
          child.kill("SIGTERM");
          finish(() => {
            logFailure("output_limit", "salida demasiado grande");
            reject(new ClaudeCodeError("output_limit", CLAUDE_CODE_MESSAGES.outputLimit));
          });
          return;
        }
        out.push(chunk);
      });
      child.stderr.on("data", (chunk: Buffer) => {
        if (err.reduce((total, item) => total + item.length, 0) < 64 * 1024) err.push(chunk);
      });
      child.on("close", (code) => finish(() => resolve({
        stdout: Buffer.concat(out).toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
        exitCode: code,
      })));
      // Si el proceso termina antes de leer, la escritura falla: lo resuelve `close`.
      child.stdin.on("error", () => {});
      child.stdin.end(request.input, "utf8");
    });

    return interpretClaudeCodeOutput(stdout, exitCode, stderr);
  } finally {
    await rm(workdir, { recursive: true, force: true });
  }
}
