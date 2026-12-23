// Ejecuta un script de TypeScript del proyecto con el alias `@/`.
// Uso: node scripts/run.mjs scripts/<archivo>.ts [argumentos]
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const [script, ...args] = process.argv.slice(2);
if (!script) throw new Error("Indica el script que quieres ejecutar.");
// El cargador sigue abierto mientras corre el script: Prisma y los propios
// scripts importan módulos sobre la marcha.
const loader = await createServer({
  configFile: false,
  logLevel: "error",
  appType: "custom",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
});
try {
  const { main } = await loader.ssrLoadModule(fileURLToPath(new URL(`../${script}`, import.meta.url)));
  await main(args);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
await loader.close();
process.exit();
