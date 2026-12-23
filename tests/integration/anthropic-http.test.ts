import Anthropic from "@anthropic-ai/sdk";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { AnthropicPromptAnalyzer } from "@/infrastructure/ai/anthropic-prompt-analyzer";
import { parsePromptAnalysisResult } from "@/domain/prompt-analysis";
import { startFakeAnthropicServer, type FakeScenario } from "../support/fake-anthropic-server";
import { PromptAnalysisService } from "@/application/prompt-analysis-service";
import { InMemoryPromptProjectRepository } from "@/infrastructure/persistence/in-memory-prompt-project-repository";
import { InMemoryPromptAnalysisRepository } from "@/infrastructure/persistence/in-memory-prompt-analysis-repository";
import { createPrismaClient } from "@/infrastructure/persistence/prisma-client";
import { PrismaPromptProjectRepository } from "@/infrastructure/persistence/prisma-prompt-project-repository";
import { PrismaPromptAnalysisRepository } from "@/infrastructure/persistence/prisma-prompt-analysis-repository";
import { requireTestDatabaseUrl } from "@/config/env";
import { randomUUID } from "node:crypto";
import { AnthropicAiProvider } from "@/infrastructure/ai/anthropic-ai-provider";
import { AiOutputLimitError } from "@/domain/ports/ai-provider";
import { PromptImprovementService } from "@/application/prompt-improvement-service";

describe("Anthropic Messages HTTP simulado", () => {
  let server: Awaited<ReturnType<typeof startFakeAnthropicServer>>;
  beforeAll(async () => { server = await startFakeAnthropicServer(); });
  afterAll(async () => server.close());
  afterEach(() => { server.setScenario("valid"); server.setResponsePayload(null); server.setRawText(null); server.setStopReason("end_turn"); });
  const analyzer = () => new AnthropicPromptAnalyzer(new Anthropic({ apiKey: "test-only-fake-key", baseURL: server.baseURL, timeout: 150, maxRetries: 0, logLevel: "off" }), "test-model");
  it("NEXO-AI-002 y T5: SDK realiza petición con credencial configurada y respuesta válida", async () => {
    const output = await analyzer().analyze({ promptText: "ejemplo no sensible" });
    expect(parsePromptAnalysisResult(output.payload).sections).toHaveLength(7);
    expect(server.getMetadata().authorizationMatches).toBe(true);
  });
  it("NEXO-AI-002 y 009: persiste la respuesta HTTP y la recupera desde otra conexión", async () => {
    server.setScenario("valid");
    const prisma = createPrismaClient(requireTestDatabaseUrl());
    try {
      const user = await prisma.user.create({ data: { email: `${randomUUID()}@example.com` } });
      const projects = new PrismaPromptProjectRepository(prisma);
      const analyses = new PrismaPromptAnalysisRepository(prisma);
      const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: user.id, name: "prueba", baseText: "ejemplo no sensible" });
      const service = new PromptAnalysisService(projects, analyses, analyzer);
      const result = await service.analyzeActiveVersion(project.id);
      expect(result.sourceVersionId).toBe(initialVersion.id);
      expect(result.sections.map((s) => s.key)).toEqual(["role", "task", "audience", "context", "tone", "format", "examples"]);
      const reloaded = createPrismaClient(requireTestDatabaseUrl());
      try {
        const recovered = await new PrismaPromptAnalysisRepository(reloaded).findLatestByProject(project.id);
        expect(recovered).toEqual(result);
        expect(recovered?.sourceVersionId).toBe(initialVersion.id);
      } finally { await reloaded.$disconnect(); }
    } finally { await prisma.$disconnect(); }
  });
  it.each([["invalid-json", "invalid_response"], ["401", "configuration"], ["429", "unavailable"], ["500", "unavailable"], ["timeout", "unavailable"]] as const)("NEXO-AI-006 y 007: %s normaliza como %s", async (scenario: FakeScenario, kind) => {
    server.setScenario(scenario);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try { await expect(analyzer().analyze({ promptText: "ejemplo no sensible" })).rejects.toMatchObject({ kind }); expect(JSON.stringify(log.mock.calls)).not.toContain("test-only-fake-key"); expect(JSON.stringify(log.mock.calls)).not.toContain("ejemplo no sensible"); }
    finally { log.mockRestore(); }
  });
  it("NEXO-AI-006: un esquema incorrecto no supera el validador", async () => {
    server.setScenario("invalid-schema");
    const output = await analyzer().analyze({ promptText: "ejemplo no sensible" });
    expect(() => parsePromptAnalysisResult(output.payload)).toThrow();
  });
  it.each(["invalid-json", "invalid-schema", "401", "429", "500", "timeout"] as const)("NEXO-AI-006 y 007: %s no persiste análisis y conserva la versión", async (scenario) => {
    server.setScenario(scenario);
    const projects = new InMemoryPromptProjectRepository();
    const analyses = new InMemoryPromptAnalysisRepository();
    const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "prueba", baseText: "ejemplo no sensible" });
    const service = new PromptAnalysisService(projects, analyses, analyzer);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(service.analyzeActiveVersion(project.id)).rejects.toThrow();
      expect(await analyses.findLatestByProject(project.id)).toBeNull();
      expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
      expect(JSON.stringify(log.mock.calls)).not.toContain("ejemplo no sensible");
    } finally { log.mockRestore(); }
  });

  it("NEXO-PROMPT-501–506 y 511: el adaptador HTTP falso valida las cuatro operaciones sin persistir resultados", async () => {
    const projects = new InMemoryPromptProjectRepository();
    const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "prueba", baseText: "Redacta una guía para principiantes." });
    const provider = () => new AnthropicAiProvider(new Anthropic({ apiKey: "test-only-fake-key", baseURL: server.baseURL, timeout: 150, maxRetries: 0, logLevel: "off" }), "test-model");
    const service = new PromptImprovementService(projects, provider);
    server.setResponsePayload({ findings: [{ severity: "medium", evidence: "principiantes", issue: "No define conocimientos previos", suggestion: "Explicita los conocimientos." }] });
    expect((await service.diagnose(project.id)).data).toHaveLength(1);
    server.setResponsePayload({ techniques: [{ id: "contexto", name: "Contexto", purpose: "Aclarar", instruction: "Define conocimientos previos." }] });
    const techniques = (await service.recommendTechniques(project.id)).data;
    server.setResponsePayload({ content: "Redacta una guía introductoria estructurada.", changeSummary: "Aclara audiencia y estructura." });
    expect((await service.applyTechniques(project.id, techniques)).data).toMatchObject({ content: expect.stringContaining("introductoria") });
    server.setResponsePayload({ variants: [{ id: "a", approach: "Breve", content: "Guía breve." }, { id: "b", approach: "Paso a paso", content: "Guía por pasos." }] });
    expect((await service.generateVariants(project.id, 2)).data).toHaveLength(2);
    server.setResponsePayload({ content: "Guía para principiantes con ejemplos.", changeSummary: "Añade ejemplos." });
    expect((await service.adjust(project.id, "Añade ejemplos")).data).toMatchObject({ content: expect.stringContaining("ejemplos") });
    expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
    expect(server.getMetadata()).toMatchObject({ authorizationMatches: true });
  });

  it.each([["invalid-json", null], ["429", "unavailable"]] as const)("NEXO-PROMPT-509: respuesta %s no agrega versiones ni registra el prompt", async (scenario, expectedKind) => {
    const projects = new InMemoryPromptProjectRepository();
    const source = "dato de prueba no sensible";
    const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "prueba", baseText: source });
    const service = new PromptImprovementService(projects, () => new AnthropicAiProvider(new Anthropic({ apiKey: "test-only-fake-key", baseURL: server.baseURL, timeout: 150, maxRetries: 0, logLevel: "off" }), "test-model"));
    server.setScenario(scenario);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      if (expectedKind === "unavailable") await expect(service.diagnose(project.id)).rejects.toMatchObject({ retryable: true });
      else await expect(service.diagnose(project.id)).rejects.toThrow();
      expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
      expect(JSON.stringify(log.mock.calls)).not.toContain(source);
      expect(JSON.stringify(log.mock.calls)).not.toContain("test-only-fake-key");
    } finally { log.mockRestore(); }
  });

  describe("respuestas reales del proveedor (revisión de NEXT-002)", () => {
    const improvement = async (baseText: string) => {
      const projects = new InMemoryPromptProjectRepository();
      const { project, initialVersion } = await projects.createProjectWithInitialVersion({ ownerId: "owner", name: "prueba", baseText });
      const service = new PromptImprovementService(projects, () => new AnthropicAiProvider(new Anthropic({ apiKey: "test-only-fake-key", baseURL: server.baseURL, timeout: 500, maxRetries: 0, logLevel: "off" }), "test-model"));
      return { projects, project, initialVersion, service };
    };

    it("NEXO-PROMPT-501: pide salida estructurada y acepta JSON envuelto en un bloque de código", async () => {
      const { project, service } = await improvement("Redacta una guía para principiantes.");
      server.setRawText('```json\n{"findings":[{"severity":"high","evidence":"guía para principiantes","issue":"Falta nivel","suggestion":"Define el nivel."}]}\n```');
      expect((await service.diagnose(project.id)).data).toHaveLength(1);
      expect(server.getMetadata().lastRequest).toMatchObject({ hasOutputSchema: true, maxTokens: 4000 });
    });

    it("NEXO-PROMPT-504: el tope de salida crece con el número de variantes", async () => {
      const { project, service } = await improvement("x".repeat(9000));
      server.setResponsePayload({ variants: [{ id: "a", approach: "A", content: "Uno" }, { id: "b", approach: "B", content: "Dos" }] });
      await service.generateVariants(project.id, 2);
      const forTwo = server.getMetadata().lastRequest?.maxTokens ?? 0;
      await service.generateVariants(project.id, 4).catch(() => undefined);
      expect(server.getMetadata().lastRequest?.maxTokens ?? 0).toBeGreaterThan(forTwo);
    });

    it("NEXO-PROMPT-509: una respuesta truncada por max_tokens se informa como límite de salida", async () => {
      const { projects, project, initialVersion, service } = await improvement("Redacta una guía.");
      server.setStopReason("max_tokens");
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await expect(service.adjust(project.id, "Hazla más larga")).rejects.toBeInstanceOf(AiOutputLimitError);
        expect(await projects.listVersions(project.id)).toEqual([initialVersion]);
      } finally { log.mockRestore(); }
    });

    it("NEXO-PROMPT-504: rechaza sin llamar al proveedor si las variantes no caben en la salida", async () => {
      const { project, service } = await improvement("x".repeat(30_000));
      const before = server.getMetadata().requestCount;
      await expect(service.generateVariants(project.id, 5)).rejects.toBeInstanceOf(AiOutputLimitError);
      expect(server.getMetadata().requestCount).toBe(before);
    });
  });
});
