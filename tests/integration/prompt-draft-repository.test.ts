import { randomUUID } from "node:crypto";
import { afterAll } from "vitest";
import { requireTestDatabaseUrl } from "@/config/env";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";
import { PrismaPromptProjectRepository } from "@/infrastructure/persistence/prisma-prompt-project-repository";
import { PrismaPromptAnalysisRepository } from "@/infrastructure/persistence/prisma-prompt-analysis-repository";
import { PrismaPromptDraftRepository } from "@/infrastructure/persistence/prisma-prompt-draft-repository";
import { validAnalysisPayload } from "../support/analysis-fixtures";
import { describePromptDraftRepositoryContract } from "../support/prompt-draft-repository.contract";

const prisma = createPrismaClient(requireTestDatabaseUrl());
afterAll(() => prisma.$disconnect());
describePromptDraftRepositoryContract("PostgreSQL", async () => {
  const user = await prisma.user.create({ data: { email: `${randomUUID()}@example.com` } });
  const { project, initialVersion } = await new PrismaPromptProjectRepository(prisma).createProjectWithInitialVersion({ ownerId: user.id, name: "Prueba", baseText: "Ejemplo" });
  const analysis = await new PrismaPromptAnalysisRepository(prisma).save({ projectId: project.id, sourceVersionId: initialVersion.id, providerType: "anthropic", model: "fixture", ...parsePromptAnalysisResult(validAnalysisPayload()) });
  return { repository: new PrismaPromptDraftRepository(prisma), analysis };
});
