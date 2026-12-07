# Orden de construcción para Claude Code: Prompt Workspace

> **Histórico.** Este brief conserva el contexto de la construcción original. Desde 2026-11-27 prevalecen los roles y el flujo SDD de `AGENTS.md` y [sdd.md](../workflow/sdd.md): Claude lidera técnicamente y Codex construye.

## Contexto

Codex dirige la arquitectura y revisa el resultado. Claude Code construye. Andrés decide cambios de producto y alcance.

Repositorio: `/Users/andy/Desktop/personal/Nexo`

## Especificación aprobada

Implementa exactamente:

- `specs/prompt-creator/SPEC-PROMPT-002.md`
- `specs/foundation/SPEC.md`
- `docs/architecture/ADR-002-initial-stack.md`

## Lectura obligatoria

1. `AGENTS.md`
2. `CLAUDE.md`
3. `docs/product/context.md`
4. `docs/product/vision.md`
5. `docs/audit/prompt-creator.md`
6. `docs/audit/foundation-validation.md`
7. `specs/prompt-creator/SPEC.md`
8. `specs/prompt-creator/SPEC-PROMPT-002.md`

## Alcance

Construye el primer flujo usable del creador de prompts:

- crear un proyecto con nombre y prompt base;
- persistir el proyecto y su versión manual `v1`;
- mostrar la pantalla de trabajo con texto base, versión activa e historial;
- editar y guardar de forma no destructiva creando nuevas versiones;
- recuperar el proyecto después de recargar;
- mostrar estados de carga, éxito y error recuperable;
- mantener la separación entre presentación, casos de uso, dominio y Prisma;
- cubrir los criterios `NEXO-PROMPT-201` a `NEXO-PROMPT-209`.

## Límites estrictos

No implementes aún análisis IA, preguntas dinámicas, técnicas, diagnóstico, variantes, marcadores, Skills, Informes, Balance, autenticación ni un proveedor concreto. No presentes un stub como si fuera IA real.

## Flujo obligatorio

1. Inspecciona la fundación existente y presenta un plan breve con archivos afectados.
2. Implementa solo la especificación aprobada.
3. Ejecuta typecheck, pruebas unitarias, integración, build y revisión visual.
4. Revisa el diff por seguridad, secretos, errores de persistencia y mantenibilidad.
5. Reporta comandos exactos, resultados, criterios cubiertos, riesgos y pendientes.

Si una decisión necesaria no está cubierta por la especificación, detén esa parte y repórtala; no amplíes el alcance.
