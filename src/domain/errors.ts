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

/** Otra pestaña guardó antes: el texto que se quería reemplazar ya no es el vigente. */
export class PromptTextConflictError extends DomainError {
  constructor() { super("prompt_text_conflict", "El prompt se guardó desde otra pestaña."); }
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

/** No hay una sesión válida: hace falta iniciar sesión para continuar (SPEC-AUTH-001). */
export class UnauthenticatedError extends DomainError {
  constructor() { super("unauthenticated", "Hace falta iniciar sesión."); }
}
