# Validación de SPEC-UI-001 (estudio en una sola pantalla)

**Fecha:** 2026-12-22
**Rama:** `feat/single-screen-studio` (sin commit)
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
| NEXO-UI-010 error recuperable | `prompts.spec.ts` (análisis y reescritura) |
| NEXO-UI-011 Skills | `skills.spec.ts` |
| NEXO-UI-012 contraste AA y foco | `contrast.spec.ts`, tema claro y oscuro |
| NEXO-UI-013 secciones omitidas | `prompts.spec.ts`, `prompt-improvement-service.test.ts` |
| NEXO-UI-014 fallo de la reescritura | `prompts.spec.ts` |
| NEXO-UI-015 aviso de 12.000 caracteres | `prompts.spec.ts` |
| NEXO-UI-016 memoria entre módulos | `prompts.spec.ts` |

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

## Pendiente

- Aceptación visual de Andrés.
- La reescritura real no se repitió después de corregir las secciones omitidas.
- Móvil: solo apilado en una columna, sin revisión.
- SonarQube no se ha vuelto a ejecutar en esta rama.
