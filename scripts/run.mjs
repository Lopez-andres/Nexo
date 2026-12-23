// Ejecuta un script de TypeScript del proyecto con el alias `@/`.
// Uso: node scripts/run.mjs scripts/<archivo>.ts [argumentos]
import { fileURLToPath } from "node:url";

import { runnerImport } from "vite";

const [script, ...args] = process.argv.slice(2);
if (!script) throw new Error("Indica el script que quieres ejecutar.");
const src = fileURLToPath(new URL("../src", import.meta.url));
const { module } = await runnerImport(fileURLToPath(new URL(`../${script}`, import.meta.url)), {
  configFile: false,
  logLevel: "error",
  resolve: { alias: { "@": src } },
});
await module.main(args);
process.exit(0);
