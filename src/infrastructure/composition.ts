import { OwnedPromptProjects } from "@/application/owned-prompt-projects";
import { PromptAnalysisService } from "@/application/prompt-analysis-service";
import { PromptProjectService } from "@/application/prompt-project-service";
import { PromptDraftService } from "@/application/prompt-draft-service";
import { PromptImprovementService } from "@/application/prompt-improvement-service";
import { PromptTitleService } from "@/application/prompt-title-service";
import { SkillCreatorService } from "@/application/skill-creator-service";
import type { CurrentOwnerProvider } from "@/domain/ports/current-owner";
import type { UserId } from "@/domain/user";

import { ConfigurationError, readAiBackend } from "@/config/env";
import { AiProviderError, type AiProvider } from "@/domain/ports/ai-provider";
import { PromptAnalyzerError, type PromptAnalyzer } from "@/domain/ports/prompt-analyzer";

import { createAnthropicPromptAnalyzer } from "./ai/anthropic-prompt-analyzer";
import { createAnthropicAiProvider } from "./ai/anthropic-ai-provider";
import { createClaudeCodeAiProvider, createClaudeCodePromptAnalyzer } from "./ai/claude-code-adapters";
import { getGoogleAuth, requireAccess } from "./auth/access";
import { LocalWorkspaceOwnerProvider } from "./persistence/local-workspace-owner";
import { getPrismaClient } from "./persistence/prisma-client";
import { PrismaPromptAnalysisRepository } from "./persistence/prisma-prompt-analysis-repository";
import { PrismaPromptProjectRepository } from "./persistence/prisma-prompt-project-repository";
import { PrismaPromptDraftRepository } from "./persistence/prisma-prompt-draft-repository";

/**
 * Proveedor de IA según `AI_PROVIDER`: API de Anthropic (ADR-004) o el CLI
 * local de Claude Code para uso personal (ADR-007). Se resuelve en cada
 * operación, así que abrir la app no exige configuración de IA.
 */
function createAiProvider(): AiProvider {
  let backend;
  try { backend = readAiBackend(); }
  catch (error) {
    if (error instanceof ConfigurationError) throw new AiProviderError("anthropic", false, `La configuración de IA no es válida. ${error.message}`);
    throw error;
  }
  return backend === "claude-code" ? createClaudeCodeAiProvider() : createAnthropicAiProvider();
}

function createPromptAnalyzer(): PromptAnalyzer {
  let backend;
  try { backend = readAiBackend(); }
  catch (error) {
    if (error instanceof ConfigurationError) throw new PromptAnalyzerError("configuration", error.message);
    throw error;
  }
  return backend === "claude-code" ? createClaudeCodePromptAnalyzer() : createAnthropicPromptAnalyzer();
}

/**
 * Raíz de composición del servidor: único lugar donde la aplicación conecta
 * los casos de uso con Prisma. La capa de presentación (`src/app`) importa
 * de aquí y nunca de Prisma directamente (NEXO-PROMPT-209).
 */
export function getPromptProjectService(): PromptProjectService {
  return new PromptProjectService(ownedProjects());
}

/** Prompts de quien hace la petición: es el único repositorio que recibe la presentación (NEXO-AUTH-007). */
function ownedProjects(): OwnedPromptProjects {
  return new OwnedPromptProjects(new PrismaPromptProjectRepository(getPrismaClient()), getCurrentOwnerProvider());
}

export function getPromptDraftService(): PromptDraftService {
  const prisma = getPrismaClient();
  return new PromptDraftService(ownedProjects(), new PrismaPromptAnalysisRepository(prisma), new PrismaPromptDraftRepository(prisma));
}

/** Creador de skills: solo usa el proveedor de IA; no tiene persistencia (SPEC-SKILL-001). */
export function getSkillCreatorService(): SkillCreatorService {
  return new SkillCreatorService(createAiProvider);
}

/** Operaciones de mejora con IA: devuelven texto y no guardan nada. */
export function getPromptImprovementService(): PromptImprovementService {
  return new PromptImprovementService(ownedProjects(), createAiProvider);
}

/** Títulos de los prompts anteriores a SPEC-PROMPT-006; solo lo usa `scripts/`. */
export function getPromptTitleService(): PromptTitleService {
  return new PromptTitleService(new PrismaPromptProjectRepository(getPrismaClient()), createAiProvider);
}

/**
 * Análisis de prompts. El adaptador se crea al analizar: abrir
 * un proyecto no exige configuración de IA.
 */
export function getPromptAnalysisService(): PromptAnalysisService {
  return new PromptAnalysisService(
    ownedProjects(),
    new PrismaPromptAnalysisRepository(getPrismaClient()),
    createPromptAnalyzer,
  );
}

/** Propietario del espacio local, sin petición de por medio; solo lo usa `scripts/`. */
export function getLocalOwnerProvider(): CurrentOwnerProvider {
  return new LocalWorkspaceOwnerProvider(getPrismaClient());
}

/**
 * Propietario de la petición en curso: la persona con sesión o, en modo local,
 * el usuario del espacio local. Se resuelve una vez por servicio, así que una
 * sesión que caduca durante una llamada larga a la IA no pierde el resultado.
 */
export function getCurrentOwnerProvider(): CurrentOwnerProvider {
  let ownerId: Promise<UserId> | undefined;
  return {
    getCurrentOwnerId: () => ownerId ??= requireAccess().then(({ user }) => user?.id ?? getLocalOwnerProvider().getCurrentOwnerId()),
  };
}

export { requireAccess };

/** Rutas de inicio de sesión que atiende Better Auth. */
export function handleAuthRequest(request: Request): Promise<Response> {
  return getGoogleAuth().handler(request);
}

/** Resuelve si la base responde; rechaza en caso contrario. */
export async function pingDatabase(): Promise<void> {
  await getPrismaClient().$queryRaw`SELECT 1`;
}
