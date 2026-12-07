import { getDatabaseConfigurationStatus, type DatabaseConfigurationStatus } from "@/config/env";

/**
 * Comprobación de salud (NEXO-FOUNDATION-002).
 *
 * Semántica: si el proceso responde, `HTTP 200`. El cuerpo indica el estado de
 * cada dependencia para que la ausencia de base de datos en desarrollo no se
 * confunda con una caída de la aplicación. Nunca incluye valores de
 * configuración, URLs ni mensajes de error internos.
 */

export type DatabaseHealth = "up" | "down" | "not_configured" | "misconfigured";

export interface HealthReport {
  readonly status: "ok" | "degraded";
  readonly service: "nexo";
  readonly timestamp: string;
  readonly checks: {
    readonly database: DatabaseHealth;
  };
}

export interface HealthDependencies {
  readonly databaseConfiguration: () => DatabaseConfigurationStatus;
  /** Debe resolver si la base responde y rechazar en caso contrario. */
  readonly pingDatabase: () => Promise<void>;
  readonly now: () => Date;
  readonly timeoutMs: number;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function checkDatabase(deps: HealthDependencies): Promise<DatabaseHealth> {
  const configuration = deps.databaseConfiguration();
  if (configuration === "missing") return "not_configured";
  if (configuration === "invalid") return "misconfigured";
  try {
    await withTimeout(deps.pingDatabase(), deps.timeoutMs);
    return "up";
  } catch (error) {
    // Solo el tipo de error: los mensajes de los drivers pueden contener datos de conexión.
    const kind = error instanceof Error ? error.name : "unknown";
    console.error(`[health] la comprobación de base de datos falló (${kind}).`);
    return "down";
  }
}

export async function buildHealthReport(deps: HealthDependencies): Promise<HealthReport> {
  const database = await checkDatabase(deps);
  return {
    status: database === "up" ? "ok" : "degraded",
    service: "nexo",
    timestamp: deps.now().toISOString(),
    checks: { database },
  };
}

export const defaultHealthDependencies = (
  pingDatabase: () => Promise<void>,
): HealthDependencies => ({
  databaseConfiguration: () => getDatabaseConfigurationStatus(),
  pingDatabase,
  now: () => new Date(),
  timeoutMs: 2000,
});
