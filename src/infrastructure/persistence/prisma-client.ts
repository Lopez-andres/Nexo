import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import { PrismaPg } from "@prisma/adapter-pg";

import { readDatabaseSource, requireDatabaseUrl } from "@/config/env";
import { PrismaClient } from "@/generated/prisma/client";

/** Crea un cliente Prisma para una URL concreta (usado por pruebas y scripts). */
export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/**
 * Cliente para la base del backend de Amplify (SPEC-DEPLOY-001). No hay URL:
 * el conector pide una credencial temporal y la renueva al abrir cada conexión.
 * Su configuración es asíncrona, así que se resuelve al conectar, y un fallo se
 * reintenta en la siguiente operación.
 */
function createAmplifyPrismaClient(): PrismaClient {
  const connector = createDatabaseConnector();
  return new PrismaClient({
    adapter: {
      provider: "postgres",
      adapterName: "@prisma/adapter-pg",
      connect: async () => new PrismaPg(await connector.pgConfig()).connect(),
    },
  });
}

// En desarrollo, la recarga en caliente reevalúa los módulos: se reutiliza el
// cliente para no abrir un pool de conexiones nuevo en cada recarga.
const globalForPrisma = globalThis as unknown as { nexoPrisma?: PrismaClient };

/**
 * Cliente compartido de la aplicación. Se crea de forma perezosa: si falta
 * la base de datos, la aplicación sigue iniciando y solo fallan (con un error
 * accionable) las operaciones que necesitan la base de datos.
 */
export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.nexoPrisma) {
    globalForPrisma.nexoPrisma = readDatabaseSource() === "amplify"
      ? createAmplifyPrismaClient()
      : createPrismaClient(requireDatabaseUrl());
  }
  return globalForPrisma.nexoPrisma;
}
