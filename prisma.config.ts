import { defineConfig } from "prisma/config";

// Prisma 7 no carga `.env` automáticamente. Usamos el cargador nativo de Node
// para no añadir dependencias. Si no existe `.env` (CI, producción), se usan
// las variables ya definidas en el entorno.
try {
  process.loadEnvFile();
} catch {
  // Sin archivo `.env`: se continúa con el entorno del proceso.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Puede no estar definida para `prisma generate`; los comandos que
    // necesitan la base (migrate, status) fallan con un error explícito.
    url: process.env.DATABASE_URL,
  },
});
