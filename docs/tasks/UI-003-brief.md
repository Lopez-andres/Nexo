# Plan técnico y tareas: SPEC-UI-002, SPEC-PROMPT-006 y SPEC-SKILL-002

**Estado:** aprobado (Andrés, 2026-12-22); T1 a T12 construidas; muestra con IA real revisada el 2026-12-23. Evidencia: `docs/audit/guided-skills-and-final-prompt-validation.md`. Construye Claude.
**Rama:** `feat/guided-skills-and-final-prompt`, desde `feat/single-screen-studio`.

## Decisiones de implementación

- **Texto único:** según ADR-008. El puerto cambia `appendVersion*`, `listVersions` y `findVersion` por `findCurrentText` y `saveCurrentText(projectId, content, source, expectedNumber)`, y añade `renameProject`. El repositorio en memoria cumple el mismo contrato.
- **Límite de 10:** en `createProjectWithInitialVersion`, dentro de su transacción y con la fila del usuario bloqueada. Borra en orden de claves foráneas (ajustes, decisiones, análisis, versiones y proyecto).
- **Guardado:** espera de 1 s sin escribir y guardado inmediato al cambiar de ruta u ocultar la página. Si se cierra la pestaña con algo pendiente, el navegador avisa.
- **Operaciones largas:** el estado de la llamada pasa de los componentes a un registro en memoria por prompt o skill, para que cambiar de módulo no pierda el resultado.
- **Título:** campo `title` en la salida del análisis. Se guarda en `prompt_projects.name`, no en el análisis. `parsePromptAnalysisResult` lo trata aparte para que los análisis ya guardados sigan siendo válidos.
- **Títulos de los existentes:** `scripts/title-existing-prompts.ts`, una sola llamada para los 13, con vista previa antes de escribir. No se ejecuta en pruebas ni al arrancar.
- **Cambio de una sección tras terminar:** reutiliza `adjust` con la decisión de esa sección como instrucción.
- **Editor:** `PromptEditor` con un `textarea` sobre una cuadrícula que repite cada línea y su número, con la misma letra y ancho. Sin librerías nuevas. Pantalla completa con `<dialog>`.
- **Franja:** un componente `StepTrack` compartido por los dos módulos.
- **Sonidos y carga:** `sounds.ts` (Web Audio, recetas del artefacto) y `LoadingPanel`, compartidos. El silencio usa la clave `nexo-sound`.
- **Deslizamiento:** animación CSS del contenedor según el sentido del cambio. No usa la opción experimental `viewTransition` de Next.
- **Skills:** `options` en el esquema del análisis, nuevo método `shape` en `SkillCreatorService` y reglas por destino en `src/domain/skill-practices.ts`, con enlace y fecha. Antes de escribirlas se releen completas las cuatro páginas oficiales; la de Claude Code se consultó en parte resumida.
- **Monkey:** propio, sobre Playwright, sin dependencias nuevas. Un generador con semilla elige entre los controles visibles, con más peso para los clics. Se descartó [gremlins.js](https://github.com/marmelab/gremlins.js): pierde el estado al recargar o cambiar de página y solo conoce errores genéricos. La idea de semilla y pesos por tipo de evento viene de [Android Monkey](https://developer.android.com/studio/test/other-testing-tools/monkey).
- Las instrucciones para la IA siguen sin pedir razonamiento privado y tratan el texto de la persona como datos.

## Tareas

| Tarea | Criterios | Evidencia |
|---|---|---|
| T1. Texto único y límite de 10: puerto, repositorios, migración y servicios | PROMPT-602, 604 a 606, 614 | Contrato en memoria y PostgreSQL; prueba de la migración con versiones previas |
| T2. Título: análisis, respaldo y script | PROMPT-608, 609 | Unitarias; vista previa del script |
| T3. Técnicas en análisis, opciones y reescritura | PROMPT-610 a 612 | Unitarias de instrucciones y parser; muestra real |
| T4. Editor, guardado automático, `Deshacer` y salida | PROMPT-601, 603, 607, 613; UI-020, 021 | Playwright |
| T5. Franja, resumen del paso y `Empezar de nuevo` | UI-018, 019, 022, 023 | Playwright |
| T6. Historial por fecha | UI-017 | Unitarias de agrupación y Playwright |
| T7. Sonidos, carga y operaciones que sobreviven al cambio de módulo | UI-024 a 026 | Unitarias de recetas y Playwright |
| T8. Deslizamiento y movimiento reducido | UI-027, 028 | Playwright con las dos preferencias |
| T9. Opciones en Skills | SKILL-012 a 014 | Unitarias del parser y Playwright |
| T10. Moldeado por herramienta y rutas | SKILL-015 a 021 | Unitarias del servicio y Playwright |
| T11. Pruebas Monkey: muchos clics y muchas peticiones | UI-030, 031; PROMPT-615 | Playwright e integración, con las semillas y los fallos encontrados |
| T12. Contraste, marcas de reemplazo en las specs anteriores y evidencia | UI-029 y todos | Suites, build y `docs/audit/guided-skills-and-final-prompt-validation.md` |

Orden: T1 → T2 → T3, luego T4 a T8 y por último T9 a T12. Un commit por tarea.

## Verificaciones

- `tsc --noEmit`, Vitest con cobertura (`unit` e `integration`), Playwright y build.
- Pruebas de arquitectura: dependencias por capas, textos fuera de los logs y skills sin persistencia.
- Copia de seguridad de la base local antes de migrar.
- Muestra real con Claude Code local: seis prompts (uno por tipo de tarea) y cuatro skills (una por herramienta). Son unas 20 llamadas contra la cuenta de Andrés; se pide su visto bueno antes de lanzarlas.

## Reglas

- Las pruebas E2E usan siempre el servidor simulado.
- La migración no borra ninguna fila. El límite de 10 solo borra al crear un prompt.
- Sin push, fusión ni cambios en los PR 1 y 2 sin autorización.
