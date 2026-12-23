# Validación de SPEC-UI-001 (estudio en una sola pantalla)

**Fecha:** 2026-12-22
**Rama:** `feat/single-screen-studio`
**Plan:** `docs/tasks/UI-002-brief.md`
**Construido por:** Claude

## Trazabilidad

| Criterio | Evidencia |
|---|---|
| NEXO-UI-001 barra y tema recordado | `prompts.spec.ts` |
| NEXO-UI-002 entrada sin nombre y análisis directo | `prompts.spec.ts` |
| NEXO-UI-003 recientes | `prompts.spec.ts`, contrato del repositorio |
| NEXO-UI-004 sin desplazar la página | `prompts.spec.ts` a 1280×720 |
| NEXO-UI-005 y 006 recolección y franja | `prompts.spec.ts` |
| NEXO-UI-007 `Terminar` guarda una sola versión | `prompts.spec.ts`, `prompt-improvement-service.test.ts` |
| NEXO-UI-008 ajuste libre con confirmación | `prompts.spec.ts` |
| NEXO-UI-009 versiones, copiar, descargar y editar | `prompts.spec.ts` |
| NEXO-UI-010 error recuperable sin perder lo escrito | `prompts.spec.ts` (análisis, reescritura, fallo al guardar, edición y propuesta abiertas) |
| NEXO-UI-011 Skills | `skills.spec.ts` |
| NEXO-UI-012 contraste AA y foco | `contrast.spec.ts`, tema claro y oscuro |
| NEXO-UI-013 secciones omitidas | `prompts.spec.ts`, `prompt-improvement-service.test.ts` |
| NEXO-UI-014 fallo de la reescritura | `prompts.spec.ts` |
| NEXO-UI-015 aviso de 12.000 caracteres | `prompts.spec.ts` |
| NEXO-UI-016 memoria entre módulos y al volver a analizar | `prompts.spec.ts` |

## Verificaciones

- `npx tsc --noEmit`: aprobado.
- `npx vitest run`: 37 archivos, 506 pruebas (unitarias e integración).
- `npx playwright test`: 25 pruebas, dos pasadas seguidas sin fallos; 26 tras añadir la prueba del desplazamiento en Skills.
- `npm run build`: aprobado.
- Con el proveedor local Claude Code (Pro): un análisis y una reescritura reales.

## Fallos encontrados al cerrar

- El aviso de 12.000 caracteres se había perdido al unir los pasos de `Terminar`. Restaurado.
- La reescritura añadía secciones omitidas. Corregido en el dominio y en las instrucciones.
- Las pruebas E2E habrían usado el Claude Code local del `.env`. Ahora fijan `AI_PROVIDER=anthropic`.
- `next dev` recargaba la página en bucle (`HMR hash mismatch`, Next 16.4.6) con la caché `.next/dev` acumulada; al borrarla desapareció. Las E2E corren ahora contra la versión compilada.

## Correcciones de la auditoría del PR (2026-12-22)

- `npm run dev` y `npm start` escuchaban en toda la red local. Ahora solo en `localhost`; lo comprueba `tests/unit/architecture/local-only.test.ts`.
- `Terminar` borraba una edición a mano o una propuesta sin guardar, y volver a analizar borraba la hoja. Ahora se conservan.
- Si fallaba el guardado, lo reescrito se perdía aunque el aviso decía lo contrario. Ahora queda como propuesta.
- `npm run test:coverage` fallaba (58,12 % de líneas; mínimo 60 %). Los componentes `.tsx` salen del cálculo por decisión de Andrés: 91,27 %.
- Resultado: 38 archivos y 508 pruebas de Vitest con cobertura, 30 pruebas de Playwright, tipos y build aprobados.

## Pendiente

- Hallazgos menores de la auditoría sin corregir: guardar una edición recuperada sobre una versión más nueva, secciones omitidas con subtítulos `###`, mensaje del límite de uso del plan, borradores de más de 19.000 caracteres, aviso de salida de Skills estando en Prompts, «Guardar extensión» que llama a la IA y README desactualizado.
- Aceptación visual de Andrés.
- La reescritura real no se repitió después de corregir las secciones omitidas.
- Móvil: solo apilado en una columna, sin revisión.
- SonarQube no se ha vuelto a ejecutar en esta rama.
