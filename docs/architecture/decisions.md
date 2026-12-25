# Decisiones de arquitectura

Este archivo es el índice de ADR. Las decisiones no se consolidan aquí sin separar antes contexto, alternativas y consecuencias.

## Estado actual

- ADR-001 está aprobada: producto por fases con fundación extensible.
- ADR-002 está aprobada: TypeScript, Next.js, PostgreSQL y Prisma como base inicial.
- ADR-004 está aprobada: Anthropic API será el primer adaptador real detrás del puerto interno.
- ADR-007 está aceptada: [proveedor local Claude Code](ADR-007-claude-code-local-provider.md) para uso personal: cada persona con su cuenta y en su equipo.
- ADR-008 está aprobada: [un solo texto vigente por prompt](ADR-008-single-current-text.md), en lugar del historial de versiones.
- ADR-006 tiene un borrador de opciones sin decisión: [conexiones de proveedor por usuario](ADR-006-provider-connections-draft.md).
- ADR-003 está construida y pendiente de aprobación: [inicio de sesión con Google mediante Better Auth](ADR-003-google-sign-in.md).
- ADR-005 está aprobada: [base de datos del backend de Amplify](ADR-005-amplify-database.md). La aplicación ya se publica con AWS Amplify.
- La arquitectura actual del artefacto es un monolito HTML/CSS/JavaScript dependiente de Claude.

## Próximas decisiones

- ADR-006: decidir conexiones de proveedores por usuario y almacén de secretos tras revisar el borrador.

Cada ADR seguirá la plantilla de `docs/architecture/adr-template.md`.
