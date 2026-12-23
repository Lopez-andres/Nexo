import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { PROJECT_ROOT } from "../../support/test-env";

it("NEXO-PROMPT-316: draft flow does not directly import AI adapters or log user content", () => {
  const files = ["src/domain/prompt-draft.ts", "src/domain/ports/prompt-draft-repository.ts", "src/application/prompt-draft-service.ts", "src/infrastructure/persistence/prisma-prompt-draft-repository.ts", "src/infrastructure/persistence/in-memory-prompt-draft-repository.ts", "src/app/prompts/draft-actions.ts", "src/app/prompts/draft-handlers.ts", "src/app/prompts/[projectId]/sections-pane.tsx", "src/app/prompts/[projectId]/studio.tsx", "src/app/prompts/[projectId]/result-sheet.tsx", "src/app/prompts/prompt-session.ts", "src/app/prompts/prompt-sessions.ts", "src/app/_components/text-sheet.tsx"];
  for (const file of files) {
    const source = readFileSync(path.join(PROJECT_ROOT, file), "utf8");
    expect(source, file).not.toMatch(/@anthropic-ai|infrastructure\/ai|console\s*\./);
  }
  const panel = readFileSync(path.join(PROJECT_ROOT, "src/app/prompts/[projectId]/sections-pane.tsx"), "utf8");
  expect(panel).toContain('complete: "Detectada en tu texto"');
  expect(panel).toContain('pending: "Pendiente"');
  expect(panel).toContain('answered: "Respondida"');
});
