# Orden de construcción para Claude Code

> **Histórico.** Este brief conserva el contexto de la construcción original. Desde 2026-11-27 prevalecen los roles y el flujo SDD de `AGENTS.md` y [sdd.md](../workflow/sdd.md): Claude lidera técnicamente y Codex construye.

## Contexto

Estás trabajando como constructor de Nexo. Codex actúa como líder técnico y arquitecto. Andrés decide cambios de producto y alcance.

Repositorio: `/Users/andy/Desktop/personal/Nexo`

## Especificación aprobada

Implementa exactamente:

- `specs/foundation/SPEC.md`
- `docs/architecture/ADR-002-initial-stack.md`

La base aprobada es TypeScript + Next.js + PostgreSQL + Prisma.

## Lectura obligatoria antes de editar

1. `AGENTS.md`
2. `CLAUDE.md`
3. `docs/product/context.md`
4. `docs/product/vision.md`
5. `docs/architecture/ADR-001-product-foundation.md`
6. `docs/architecture/ADR-002-initial-stack.md`
7. `specs/foundation/SPEC.md`

## Alcance de esta tarea

Construye la fundación ejecutable de Nexo:

- inicialización de la aplicación web;
- configuración segura de entorno;
- contratos de dominio para usuario, proyecto, versión y conexión de proveedor;
- puertos para persistencia y proveedores de IA;
- modelo inicial y migraciones de PostgreSQL con Prisma;
- shell inicial de Nexo orientado al creador de prompts;
- comprobación de salud;
- prueba mínima de lectura y escritura del repositorio de proyectos;
- documentación de instalación, desarrollo, pruebas y migraciones.

## Límites

No implementes todavía:

- análisis o reescritura con IA;
- integración real con Claude, OpenAI, Gemini u otro proveedor;
- autenticación completa;
- Skills, Informes, Balance o evaluación automática;
- colaboración, compartir proyectos o datos del Vault;
- secretos reales ni claves API.

Si una decisión necesaria no está cubierta por la especificación, detén esa parte, documenta la duda y reporta el bloqueo. No amplíes el alcance por iniciativa propia.

## Flujo de trabajo requerido

1. Inspecciona el repositorio y confirma que parte solo de documentación.
2. Presenta un plan breve con archivos que cambiarás.
3. Implementa solo el alcance aprobado.
4. Ejecuta las verificaciones indicadas en la especificación.
5. Revisa el diff por seguridad, secretos, dependencias, rendimiento y mantenibilidad.
6. Entrega un reporte con cambios, pruebas exactas, riesgos y pendientes.

## Criterios de finalización

La tarea solo está terminada si los criterios `NEXO-FOUNDATION-001` a `NEXO-FOUNDATION-008` de la especificación tienen evidencia de verificación o una limitación claramente documentada.
