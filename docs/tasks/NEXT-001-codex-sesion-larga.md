# NEXT-001: sesión larga de Codex

**Rol:** Codex construye y verifica. Claude revisa. Andrés decide.
**Lectura obligatoria:** `AGENTS.md`, `docs/product/context.md`, `docs/workflow/specification-method.md`, `docs/workflow/sdd.md`.

## Reglas

- Bloques en orden. Al cerrar cada uno: commit y un reporte corto; sigue sin esperar.
- Si algo exige una decisión de producto, anótala y pasa al bloque siguiente. No inventes comportamiento.
- Trabaja en la rama `codex/next-001`, creada desde la actual. Sin push ni merge.
- Nunca incluyas `.env`, `reports/`, `Icon` ni datos personales en un commit.
- Sin dependencias nuevas. No toques Figma.
- Las pruebas de integración necesitan PostgreSQL (`docker compose`).

## Bloque 0. Asegurar lo pendiente

1. Ejecuta `npm run typecheck`, `npm test`, `npm run test:integration` y `npm run build`.
2. Revisa `tests/integration/anthropic-http.test.ts` y `tests/support/fake-anthropic-server.ts` (sin commit todavía).
3. Commits separados: documentación y pruebas.
4. Quita "Creador de informes" de `src/app/page.tsx` (`SPEC-REPORT-001` está `superseded`).

## Bloque 1. Copiar y descargar (`SPEC-PROMPT-004`)

Escribe spec, plan técnico y tareas trazables; después constrúyelo solo si Andrés lo aprobó en su mensaje y no quedan preguntas abiertas.

- Base: punto 9 del flujo de `SPEC-PROMPT-001` y `NEXO-PROMPT-007`.
- Copiar la versión activa y descargarla como `.md`, sin modificar el texto.
- Si hay marcadores `[DATO: …]`, avisar y permitir completar (con la edición manual, que crea versión) o confirmar la copia incompleta.
- Sin IA y sin cambios de esquema. Generar marcadores (`NEXO-PROMPT-012`) queda fuera.
- Pruebas por criterio y verificación en el navegador.

## Bloque 2. Auditoría y cobertura

- Para cada criterio de `SPEC-FOUNDATION`, `SPEC-PROMPT-002`, `SPEC-PROMPT-003` y `SPEC-AI-001` (con el servidor falso), indica qué prueba lo cubre y añade las que falten.
- Revisa validación de entradas, errores, concurrencia, privacidad en logs y accesibilidad de las pantallas actuales.
- Corrige solo defectos claros y localizados.
- Entrega: `docs/audit/repo-audit-2026-12.md`.

## Bloque 3. Specs de lo que viene (solo documentos, estado `propuesta`)

1. `SPEC-PROMPT-005`: técnicas, diagnóstico, variantes y ajuste libre.
2. `SPEC-EVAL-001`: casos de prueba y comparación de versiones (`D-PR-005`).
3. `SPEC-SKILL-001`: detállala hasta que sea construible.
4. Borrador de `ADR-006` (conexión de proveedor) con opciones, sin decidir.

Cada una con criterios de aceptación y una lista corta de preguntas para Andrés.

## Bloque 4. Contexto al día

Actualiza `README.md`, `specs/README.md`, `docs/product/context.md` y `memory/` con el estado real.

## Reporte final

Qué se construyó, resultados de las verificaciones, commits, bloqueos y preguntas pendientes en una sola lista.
