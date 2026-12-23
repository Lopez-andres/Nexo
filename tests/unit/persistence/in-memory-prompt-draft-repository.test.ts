import { randomUUID } from "node:crypto";
import { parsePromptAnalysisResult, type PromptAnalysis } from "@/domain/prompt-analysis";
import { InMemoryPromptDraftRepository } from "@/infrastructure/persistence/in-memory-prompt-draft-repository";
import { validAnalysisPayload } from "../../support/analysis-fixtures";
import { describePromptDraftRepositoryContract } from "../../support/prompt-draft-repository.contract";

describePromptDraftRepositoryContract("memoria", async () => ({ repository: new InMemoryPromptDraftRepository(), analysis: { id: randomUUID(), projectId: randomUUID(), sourceTextId: randomUUID(), sourceRevision: 1, providerType: "anthropic", model: "fixture", createdAt: new Date(), ...parsePromptAnalysisResult(validAnalysisPayload()) } satisfies PromptAnalysis }));
