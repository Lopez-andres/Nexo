# Auditoría de cobertura del repositorio — diciembre de 2026

**Fecha:** 2026-12-14
**Alcance:** `SPEC-FOUNDATION-001`, `SPEC-PROMPT-002`, `SPEC-PROMPT-003` y `SPEC-AI-001` (Anthropic HTTP falso).
**Entorno:** PostgreSQL local de Docker Compose; no se usó API key real.

## Mapa de criterios y evidencia

Los criterios de interfaz con evidencia de Chrome citan una revisión previa del repositorio. Se marcan como manuales, no como pruebas automatizadas. Los criterios que dependen del comportamiento o calidad de un modelo real no quedan aceptados por usar fixtures.

### SPEC-FOUNDATION-001

| Criterio | Prueba o evidencia |
|---|---|
| NEXO-FOUNDATION-001 | Manual: `npm run dev` inicia Next.js; la dependencia de IA se solicita solo al analizar. Se repite el arranque con variables Anthropic vacías en esta auditoría. |
| NEXO-FOUNDATION-002 | `tests/unit/health/health.test.ts`; `tests/integration/health.test.ts`. |
| NEXO-FOUNDATION-003 | `tests/unit/application/prompt-project-service.test.ts`. |
| NEXO-FOUNDATION-004 | `tests/unit/application/prompt-project-service.test.ts`; `tests/integration/prisma-prompt-project-repository.test.ts`. |
| NEXO-FOUNDATION-005 | `tests/unit/architecture/domain-dependencies.test.ts`. |
| NEXO-FOUNDATION-006 | `tests/unit/config/env.test.ts`; `tests/unit/app/analysis-handlers.test.ts`. |
| NEXO-FOUNDATION-007 | Instrucciones reproducibles en `README.md` (instalación, desarrollo, pruebas y migraciones); revisión documental. |
| NEXO-FOUNDATION-008 | `docs/audit/foundation-validation.md` registra revisión manual de Chrome; esta auditoría repite el recorrido inicial. |

### SPEC-PROMPT-002

| Criterio | Prueba o evidencia |
|---|---|
| NEXO-PROMPT-201 | Manual: `docs/audit/prompt-workspace-validation.md`; recorrido actual de creación revisado en navegador. |
| NEXO-PROMPT-202 | `tests/unit/app/prompt-handlers.test.ts` valida entradas vacías, espacios y tipos inválidos sin persistir. |
| NEXO-PROMPT-203 | `tests/unit/app/prompt-handlers.test.ts`; `tests/integration/prompt-workspace.test.ts`. |
| NEXO-PROMPT-204 | Manual: `docs/audit/prompt-workspace-validation.md`; el recorrido actual mostró texto base, versión activa e historial. |
| NEXO-PROMPT-205 | `tests/unit/app/prompt-handlers.test.ts`; `tests/integration/prompt-workspace.test.ts`. |
| NEXO-PROMPT-206 | `tests/integration/prompt-workspace.test.ts` recupera versiones desde otra conexión Prisma. |
| NEXO-PROMPT-207 | `tests/unit/app/prompt-handlers.test.ts`; `tests/integration/prompt-workspace.test.ts` con PostgreSQL inaccesible. |
| NEXO-PROMPT-208 | Reemplazado por `SPEC-AI-001`: el panel ofrece explícitamente análisis con proveedor externo y explica el envío. `tests/unit/architecture/presentation-dependencies.test.ts` comprueba que la acción usa el panel/acción de servidor. |
| NEXO-PROMPT-209 | `tests/unit/architecture/presentation-dependencies.test.ts` recorre las dependencias de presentación. |

### SPEC-PROMPT-003

| Criterio | Prueba o evidencia |
|---|---|
| NEXO-PROMPT-301 | `tests/unit/application/prompt-draft-service.test.ts`; evidencia visual histórica en `docs/audit/prompt-draft-validation.md`. |
| NEXO-PROMPT-302 | Manual histórica: `docs/audit/prompt-draft-validation.md`; no tiene prueba de interacción automatizada. |
| NEXO-PROMPT-303 | Manual histórica: `docs/audit/prompt-draft-validation.md`; no tiene prueba de interacción automatizada. |
| NEXO-PROMPT-304 | `tests/unit/domain/prompt-draft.test.ts`; `tests/unit/app/draft-handlers.test.ts`. |
| NEXO-PROMPT-305 | Servicio unitario y revisión manual histórica tras recarga. Persistencia del repositorio: `tests/integration/prompt-draft-repository.test.ts`. |
| NEXO-PROMPT-306 | Manual histórica: el botón y el conteo de pendientes se revisaron en Chrome; falta una prueba automatizada de UI. |
| NEXO-PROMPT-307 | Manual histórica de previsualización antes de confirmar; sin prueba automatizada de UI. |
| NEXO-PROMPT-308 | `tests/unit/application/prompt-draft-service.test.ts`; `tests/integration/prompt-draft-repository.test.ts`; manual histórica de v2 y conservación de v1. |
| NEXO-PROMPT-309 | `tests/unit/domain/prompt-draft.test.ts`. |
| NEXO-PROMPT-310 | `tests/unit/domain/prompt-draft.test.ts`. |
| NEXO-PROMPT-311 | `tests/unit/domain/prompt-draft.test.ts` compara salida determinista. |
| NEXO-PROMPT-312 | `tests/unit/application/prompt-draft-service.test.ts`; `tests/unit/domain/prompt-draft.test.ts`. |
| NEXO-PROMPT-313 | `tests/unit/application/prompt-draft-service.test.ts`. |
| NEXO-PROMPT-314 | `tests/unit/application/prompt-draft-service.test.ts`; `tests/unit/app/draft-handlers.test.ts`. |
| NEXO-PROMPT-315 | Prueba de servicio con doble solicitud en `tests/unit/application/prompt-draft-service.test.ts`; contrato de repositorio concurrente en `tests/integration/prompt-draft-repository.test.ts`. |
| NEXO-PROMPT-316 | `tests/unit/architecture/prompt-draft-privacy.test.ts`. |
| NEXO-PROMPT-317 | `tests/unit/domain/prompt-draft.test.ts`; manual histórica de límite y conservación del texto. |
| NEXO-PROMPT-318 | `tests/unit/domain/prompt-draft.test.ts`; manual histórica del aviso no bloqueante. |
| NEXO-PROMPT-319 | `tests/unit/domain/prompt-draft.test.ts`. |
| NEXO-PROMPT-320 | `tests/unit/domain/prompt-draft.test.ts`. |
| NEXO-PROMPT-321 | `tests/unit/domain/prompt-draft.test.ts`; `tests/unit/application/prompt-draft-service.test.ts`. |
| NEXO-PROMPT-322 | `tests/unit/domain/prompt-draft.test.ts`. |

### SPEC-AI-001

| Criterio | Prueba o evidencia |
|---|---|
| NEXO-AI-001 | `tests/unit/application/prompt-analysis-service.test.ts`; `tests/unit/architecture/presentation-dependencies.test.ts`. |
| NEXO-AI-002 | `tests/integration/anthropic-http.test.ts`: petición al servidor falso y persistencia PostgreSQL ligada a la versión. |
| NEXO-AI-003 | `tests/unit/domain/prompt-analysis.test.ts`; `tests/integration/anthropic-http.test.ts` valida siete claves ordenadas. |
| NEXO-AI-004 | `tests/unit/application/prompt-analysis-service.test.ts` valida la forma fixture de preguntas/opciones; la presentación real está documentada en `docs/audit/ai-analysis-validation.md`. |
| NEXO-AI-005 | `tests/unit/application/prompt-analysis-service.test.ts` comprueba que estados missing/unclear permanecen así; una fixture no demuestra la calidad de un proveedor real. |
| NEXO-AI-006 | `tests/unit/application/prompt-analysis-service.test.ts`; servidor HTTP falso en `tests/integration/anthropic-http.test.ts` para JSON/esquema inválidos y fallos HTTP. |
| NEXO-AI-007 | `tests/unit/config/env.test.ts`, `tests/unit/app/analysis-handlers.test.ts` y escenarios 401/429/500/timeout del HTTP falso. |
| NEXO-AI-008 | `tests/unit/ai/anthropic-prompt-analyzer.test.ts` inspecciona las instrucciones y los criterios observables. |
| NEXO-AI-009 | Añadida a `tests/integration/anthropic-http.test.ts`: lee el análisis con otra conexión Prisma después de la respuesta HTTP falsa. |
| NEXO-AI-010 | `tests/unit/ai/anthropic-prompt-analyzer.test.ts`; pruebas de privacidad del flujo en `tests/integration/anthropic-http.test.ts`. |

## Validación transversal

### Entradas y errores

- Creación y edición rechazan campos vacíos/no válidos y preservan las versiones ante fallos; hay pruebas unitarias y PostgreSQL.
- El análisis normaliza configuración ausente, respuesta inválida y fallos HTTP/red sin propagar texto del proveedor a la interfaz.
- El borrador guiado valida estados, respuestas, límites y ajustes; los fallos no crean versiones parciales.
- La cobertura de interfaz sigue siendo manual para creación, estados y previsualización; Vitest corre en entorno `node` y el proyecto no tiene biblioteca DOM de interacción.

### Concurrencia

- Las versiones del repositorio se serializan con bloqueo de fila y restricción única; hay pruebas de concurrencia PostgreSQL.
- **Defecto claro corregido en esta auditoría:** una pestaña abierta en v1 podía guardar sobre una v2 ya creada y convertir el texto antiguo en la nueva versión activa. La escritura manual ahora pasa por `appendVersionAfter` y rechaza una base obsoleta; pruebas unitarias nuevas verifican conflicto y que no haya v3 accidental. La interfaz informa recargar.
- El borrador guiado ya usa escritura condicional y prueba doble envío.

### Privacidad de logs y dependencias

- Los handlers registran clase/categoría de error, no contenido. El adaptador Anthropic registra categoría y código HTTP, y desactiva los logs del SDK.
- Pruebas con secretos/texto ficticios inspeccionan logs; no se encontraron logs de prompt en los flujos revisados.
- La presentación usa la raíz de composición/acciones de servidor; no accede a Prisma ni importa el SDK. El dominio no accede a `process.env`.

### Accesibilidad de pantallas actuales

- Se observaron etiquetas para controles, jerarquía de encabezados, errores `role="alert"`, estados `role="status"`, foco visible global, disclosure nativo del historial y diálogo nativo modal de exportación.
- El aviso de exportación se opera con botones nativos, Escape y teclado; ir a editar devuelve el foco al textarea.
- No hay una suite automatizada de axe/WCAG ni una prueba completa con lector de pantalla. Contraste y anunciación con tecnologías asistivas quedan como verificación manual, no como cobertura demostrada.

## Verificaciones ejecutadas en esta auditoría

- `ANTHROPIC_API_KEY=` y `ANTHROPIC_MODEL=`: `npm run dev -- --port 3001` inició; `GET /` respondió HTTP 200. En Chrome se verificó que la portada ya no muestra Informes, el workspace conserva v2, el análisis sin configuración muestra un mensaje accionable y no altera el prompt.
- `npm run typecheck`: aprobado.
- `npm test`: 18 archivos y 243 pruebas aprobadas.
- `npm run test:integration`: 7 archivos y 50 pruebas aprobadas contra PostgreSQL.
- `npm run build`: aprobado.
- `git diff --check`: aprobado antes del commit de auditoría.

## Límites de aceptación

- El servidor falso prueba el contrato HTTP/SDK y la persistencia, no la calidad de respuestas reales ni la aceptación final de `SPEC-AI-001`.
- `NEXO-AI-005` y partes de 003/004/009/010 quedan pendientes de recorrido real con proveedor configurado según sus propios límites documentados.
- El reporte cubre cuatro especificaciones; no declara sus criterios como aceptados por esta auditoría, solo identifica evidencia y faltantes.
