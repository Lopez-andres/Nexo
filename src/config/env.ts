/**
 * Configuración de entorno (NEXO-FOUNDATION-006).
 *
 * Principios:
 * - la aplicación inicia aunque falte configuración; cada operación exige lo
 *   que necesita en el momento de usarlo;
 * - si falta un valor, el error explica qué hacer y NUNCA incluye el valor;
 * - no existen valores por defecto que simulen credenciales reales.
 */

export type ConfigurationIssue = "missing" | "invalid";

export class ConfigurationError extends Error {
  constructor(
    readonly variable: string,
    readonly issue: ConfigurationIssue,
    message: string,
  ) {
    super(message);
    this.name = "ConfigurationError";
  }
}

type Env = Readonly<Record<string, string | undefined>>;

const POSTGRES_PROTOCOLS = new Set(["postgres:", "postgresql:"]);

const SETUP_HINT =
  "Copia `.env.example` a `.env` y define el valor (consulta la sección «Configuración» del README).";

function readRequired(env: Env, variable: string): string {
  const value = env[variable]?.trim();
  if (!value) {
    throw new ConfigurationError(
      variable,
      "missing",
      `Falta la variable de entorno ${variable}. ${SETUP_HINT}`,
    );
  }
  return value;
}

function requirePostgresUrl(env: Env, variable: string): string {
  const value = readRequired(env, variable);
  let protocol: string;
  try {
    protocol = new URL(value).protocol;
  } catch {
    protocol = "";
  }
  if (!POSTGRES_PROTOCOLS.has(protocol)) {
    // El mensaje no incluye el valor: podría contener una contraseña.
    throw new ConfigurationError(
      variable,
      "invalid",
      `La variable ${variable} no es una URL de PostgreSQL válida (debe empezar por postgresql://). ${SETUP_HINT}`,
    );
  }
  return value;
}

/** URL de la base de datos principal. Lanza `ConfigurationError` si falta o es inválida. */
export function requireDatabaseUrl(env: Env = process.env): string {
  return requirePostgresUrl(env, "DATABASE_URL");
}

/** URL de la base de datos de pruebas. Lanza `ConfigurationError` si falta o es inválida. */
export function requireTestDatabaseUrl(env: Env = process.env): string {
  return requirePostgresUrl(env, "TEST_DATABASE_URL");
}

export type DatabaseConfigurationStatus = "configured" | ConfigurationIssue;

/** Estado de la configuración de base de datos, sin exponer su valor. */
export function getDatabaseConfigurationStatus(
  env: Env = process.env,
): DatabaseConfigurationStatus {
  try {
    requireDatabaseUrl(env);
    return "configured";
  } catch (error) {
    if (error instanceof ConfigurationError) return error.issue;
    throw error;
  }
}

export interface AnthropicConfiguration {
  readonly apiKey: string;
  readonly model: string;
  /** Solo si se define ANTHROPIC_BASE_URL (proxy o pruebas locales). */
  readonly baseURL: string | null;
}

const ANTHROPIC_HINT =
  "Define ANTHROPIC_API_KEY y ANTHROPIC_MODEL en el `.env` del servidor (consulta la sección «Análisis con IA» del README).";

/**
 * Configuración de Anthropic (SPEC-AI-001). Solo se lee en el servidor. Los
 * mensajes de error nombran la variable y nunca incluyen su valor.
 */
export function requireAnthropicConfiguration(env: Env = process.env): AnthropicConfiguration {
  const read = (variable: string) => {
    const value = env[variable]?.trim();
    if (!value) {
      throw new ConfigurationError(variable, "missing", `Falta la variable de entorno ${variable}. ${ANTHROPIC_HINT}`);
    }
    return value;
  };
  const apiKey = read("ANTHROPIC_API_KEY");
  const model = read("ANTHROPIC_MODEL");

  const rawBaseUrl = env.ANTHROPIC_BASE_URL?.trim();
  let baseURL: string | null = null;
  if (rawBaseUrl) {
    let protocol = "";
    try {
      protocol = new URL(rawBaseUrl).protocol;
    } catch {
      protocol = "";
    }
    if (protocol !== "https:" && protocol !== "http:") {
      throw new ConfigurationError(
        "ANTHROPIC_BASE_URL",
        "invalid",
        "La variable ANTHROPIC_BASE_URL no es una URL http(s) válida. Elimínala para usar la API de Anthropic.",
      );
    }
    baseURL = rawBaseUrl;
  }
  return { apiKey, model, baseURL };
}

/** Vía de acceso a la IA (ADR-004 y ADR-007). */
export type AiBackend = "anthropic" | "claude-code";

/**
 * `AI_PROVIDER=claude-code` usa el CLI local de Claude Code con la sesión del
 * equipo (solo uso personal, ADR-007). Vacío o `anthropic`: API de Anthropic.
 */
export function readAiBackend(env: Env = process.env): AiBackend {
  const value = env.AI_PROVIDER?.trim().toLowerCase();
  if (!value || value === "anthropic") return "anthropic";
  if (value === "claude-code") return "claude-code";
  throw new ConfigurationError(
    "AI_PROVIDER",
    "invalid",
    "La variable AI_PROVIDER solo admite «anthropic» o «claude-code». Corrígela en el `.env` del servidor y reinícialo.",
  );
}

export interface ClaudeCodeConfiguration {
  /** Ruta o nombre del ejecutable `claude`. */
  readonly bin: string;
  /** Alias o id de modelo; `null` usa el predeterminado de Claude Code. */
  readonly model: string | null;
}

const SAFE_MODEL = /^[A-Za-z0-9._\-[\]]{1,80}$/;

export function requireClaudeCodeConfiguration(env: Env = process.env): ClaudeCodeConfiguration {
  const bin = env.CLAUDE_CODE_BIN?.trim() || "claude";
  const model = env.CLAUDE_CODE_MODEL?.trim() || null;
  if (model !== null && !SAFE_MODEL.test(model)) {
    throw new ConfigurationError(
      "CLAUDE_CODE_MODEL",
      "invalid",
      "La variable CLAUDE_CODE_MODEL no es un nombre de modelo válido (ej.: sonnet, opus o un id como claude-opus-5-5).",
    );
  }
  return { bin, model };
}
