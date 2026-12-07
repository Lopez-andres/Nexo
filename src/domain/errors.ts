/**
 * Errores de dominio. El dominio no depende de frameworks, ORMs ni SDKs de IA:
 * solo usa TypeScript estándar (verificado por NEXO-FOUNDATION-005).
 */
export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class PromptVersionConflictError extends DomainError {
  constructor() { super("prompt_version_conflict", "La versión activa cambió. Recargue el proyecto y vuelva a analizar."); }
}

export class ValidationError extends DomainError {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super("validation_error", message);
  }
}

export class PromptProjectNotFoundError extends DomainError {
  constructor(readonly projectId: string) {
    super("prompt_project_not_found", `No existe el proyecto de prompt "${projectId}".`);
  }
}

export class PromptVersionNotFoundError extends DomainError {
  constructor(
    readonly projectId: string,
    readonly versionNumber: number,
  ) {
    super(
      "prompt_version_not_found",
      `No existe la versión ${versionNumber} del proyecto "${projectId}".`,
    );
  }
}
