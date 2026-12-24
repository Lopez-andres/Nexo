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

/** De dónde sale la base de datos (SPEC-DEPLOY-001). */
export type DatabaseSource = "amplify" | "url";

/**
 * En un despliegue con backend, Amplify define la rama de la base; con
 * `aws amplifygen3 local run`, la URL del backend apunta a este equipo.
 * En cualquier otro caso se usa DATABASE_URL.
 */
export function readDatabaseSource(env: Env = process.env): DatabaseSource {
  if (env.AMPLIFY_BACKEND_BRANCH_ARN?.trim()) return "amplify";
  const backendUrl = env.AMPLIFY_BACKEND_URL?.trim();
  if (!backendUrl || !URL.canParse(backendUrl)) return "url";
  return isLoopbackHost(new URL(backendUrl).host) ? "amplify" : "url";
}

export type DatabaseConfigurationStatus = "configured" | ConfigurationIssue;

/** Estado de la configuración de base de datos, sin exponer su valor. */
export function getDatabaseConfigurationStatus(
  env: Env = process.env,
): DatabaseConfigurationStatus {
  if (readDatabaseSource(env) === "amplify") return "configured";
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

/**
 * Quién puede usar Nexo (SPEC-AUTH-001). `local`: solo este equipo, sin inicio
 * de sesión. `google`: cuentas de Google autorizadas.
 */
export type AuthMode = "local" | "google";

const AUTH_HINT = "Revisa la sección «Inicio de sesión» del README.";

/** Sin valor no hay acceso: un despliegue mal configurado queda cerrado, no abierto. */
export function readAuthMode(env: Env = process.env): AuthMode {
  const value = env.AUTH_MODE?.trim().toLowerCase();
  if (value === "local" || value === "google") return value;
  throw new ConfigurationError(
    "AUTH_MODE",
    value ? "invalid" : "missing",
    `La variable AUTH_MODE debe ser «local» (solo este equipo) o «google». ${AUTH_HINT}`,
  );
}

/** `localhost`, `*.localhost`, `127.0.0.1` y `[::1]`, con o sin puerto. */
export function isLoopbackHost(host: string): boolean {
  return /^(?:(?:[a-z0-9-]+\.)*localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
}

export interface GoogleAuthConfiguration {
  readonly clientId: string;
  readonly clientSecret: string;
  /** Firma las cookies de sesión. */
  readonly secret: string;
  /** Origen público de Nexo, sin barra final. */
  readonly baseURL: string;
  /** Correos en minúsculas, o `"any"` para cualquier cuenta de Google. */
  readonly allowedEmails: ReadonlySet<string> | "any";
}

const MIN_AUTH_SECRET_LENGTH = 32;

/** Configuración del inicio de sesión. Los errores nombran la variable y nunca su valor. */
export function requireGoogleAuthConfiguration(env: Env = process.env): GoogleAuthConfiguration {
  const read = (variable: string) => {
    const value = env[variable]?.trim();
    if (!value) throw new ConfigurationError(variable, "missing", `Falta la variable de entorno ${variable}. ${AUTH_HINT}`);
    return value;
  };
  const invalid = (variable: string, reason: string) => new ConfigurationError(variable, "invalid", `La variable ${variable} ${reason} ${AUTH_HINT}`);

  const secret = read("BETTER_AUTH_SECRET");
  if (secret.length < MIN_AUTH_SECRET_LENGTH) throw invalid("BETTER_AUTH_SECRET", `debe tener al menos ${MIN_AUTH_SECRET_LENGTH} caracteres.`);

  const rawUrl = read("BETTER_AUTH_URL");
  const url = URL.canParse(rawUrl) ? new URL(rawUrl) : null;
  // Fuera de este equipo, la cookie de sesión solo puede viajar cifrada.
  if (!url || !(url.protocol === "https:" || (url.protocol === "http:" && isLoopbackHost(url.host))) || url.pathname !== "/" || url.search) {
    throw invalid("BETTER_AUTH_URL", "debe ser el origen público de Nexo, con https (http solo en localhost) y sin ruta.");
  }

  const emails = read("AUTH_ALLOWED_EMAILS").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  const any = emails.length === 1 && emails[0] === "*";
  if (!any && (emails.length === 0 || emails.some((email) => !/^[^\s@*]+@[^\s@*]+\.[^\s@*]+$/.test(email)))) {
    throw invalid("AUTH_ALLOWED_EMAILS", "debe ser una lista de correos separados por comas, o «*» para admitir cualquier cuenta de Google.");
  }
  return { clientId: read("GOOGLE_CLIENT_ID"), clientSecret: read("GOOGLE_CLIENT_SECRET"), secret, baseURL: url.origin, allowedEmails: any ? "any" : new Set(emails) };
}
