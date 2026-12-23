# Plan técnico y tareas: SPEC-PROMPT-007

**Estado:** T1 a T5 construidas (2026-12-23); pendiente la aceptación de Andrés. Evidencia: `docs/audit/response-word-limit-validation.md`. Construye Claude.
**Rama:** `feat/guided-skills-and-final-prompt`.

## Decisiones de implementación

- `src/domain/response-word-limit.ts` lee, escribe y quita la línea. Es la única fuente: lo usan la pantalla, la sesión y los servicios.
- Sin columna nueva ni migración: el límite viaja en el texto.
- `PromptImprovementService` pasa el límite como dato y, después de la IA, repone la línea si falta o cambió. No depende de que el modelo obedezca.
- `PromptAnalysisService` quita la línea antes de analizar.
- Al guardar un texto que solo cambia el límite, el análisis de esa revisión pasa a la nueva, en la misma transacción.
- Se retiran el campo de Formato, `ResponseLengthSetting`, su servicio y su acción. La tabla queda sin uso.

## Tareas

| Tarea | Criterios | Evidencia |
|---|---|---|
| T1. Dominio de la línea | 701 a 704 | Unitarias |
| T2. Servicios de IA y análisis | 705, 707 | Unitarias |
| T3. Análisis vigente al cambiar solo el límite | 706 | Integración y sesión |
| T4. Control en la hoja y retiro del campo anterior | 701 a 704, 708 | Playwright, contraste y revisión visual |
| T5. Marcas en SPEC-PROMPT-003, evidencia | todos | Suites y `docs/audit/response-word-limit-validation.md` |
