import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

import { PROJECT_ROOT } from "./test-env";

const require = createRequire(import.meta.url);
const PRISMA_CLI = path.join(path.dirname(require.resolve("prisma/package.json")), "build", "index.js");

export interface PrismaCliResult {
  readonly status: number | null;
  readonly output: string;
}

/** Ejecuta el CLI de Prisma contra una base concreta (sin tocar `.env`). */
export function runPrismaCli(args: readonly string[], databaseUrl: string): PrismaCliResult {
  const result = spawnSync(process.execPath, [PRISMA_CLI, ...args], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      PRISMA_HIDE_UPDATE_MESSAGE: "1",
    },
    encoding: "utf8",
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}
