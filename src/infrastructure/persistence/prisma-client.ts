import { PrismaPg } from "@prisma/adapter-pg";

import { requireDatabaseUrl } from "@/config/env";
import { PrismaClient } from "@/generated/prisma/client";

/** Crea un cliente Prisma para una URL concreta (usado por pruebas y scripts). */
export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// En desarrollo, la recarga en caliente reevalúa los módulos: se reutiliza el
// cliente para no abrir un pool de conexiones nuevo en cada recarga.
const globalForPrisma = globalThis as unknown as { nexoPrisma?: PrismaClient };

/**
 * Cliente compartido de la aplicación. Se crea de forma perezosa: si falta
 * DATABASE_URL, la aplicación sigue iniciando y solo fallan (con un error
 * accionable) las operaciones que necesitan la base de datos.
 */
export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.nexoPrisma) {
    globalForPrisma.nexoPrisma = createPrismaClient(requireDatabaseUrl());
  }
  return globalForPrisma.nexoPrisma;
}
