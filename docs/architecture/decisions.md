# Decisiones de arquitectura

Este archivo es el índice de ADR. Las decisiones no se consolidan aquí sin separar antes contexto, alternativas y consecuencias.

## Estado actual

- ADR-001 está aprobada: producto por fases con fundación extensible.
- ADR-002 está aprobada: TypeScript, Next.js, PostgreSQL y Prisma como base inicial.
- ADR-004 está aprobada: Anthropic API será el primer adaptador real detrás del puerto interno.
- No hay decisión sobre autenticación, autorización ni despliegue.
- La arquitectura actual del artefacto es un monolito HTML/CSS/JavaScript dependiente de Claude.

## Próximas decisiones

- ADR-003: autenticación, autorización y propietario de proyectos.
- ADR-005: despliegue, configuración y gestión de secretos.
- ADR-006: conexiones de proveedores por usuario y almacén de secretos.

Cada ADR seguirá la plantilla de `docs/architecture/adr-template.md`.
