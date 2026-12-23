import { randomUUID } from "node:crypto";

import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";

import { describePromptProjectRepositoryContract } from "../../support/prompt-project-repository.contract";

describePromptProjectRepositoryContract("en memoria", async () => ({
  repository: new InMemoryPromptProjectRepository(),
  ownerId: randomUUID(),
  otherOwnerId: randomUUID(),
}));
