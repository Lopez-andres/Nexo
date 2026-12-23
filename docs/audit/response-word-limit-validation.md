# Validación de SPEC-PROMPT-007

**Fecha:** 2026-12-23
**Rama:** `feat/guided-skills-and-final-prompt`
**Plan:** `docs/tasks/PROMPT-007-brief.md`
**Construido por:** Claude

## Trazabilidad

| Criterio | Evidencia |
|---|---|
| NEXO-PROMPT-701 a 703 activar, mover y quitar | `response-word-limit.test.ts`, `prompt-session.test.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-704 el control muestra lo que dice el texto | `response-word-limit.test.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-705 la IA conserva la línea | `prompt-improvement-service.test.ts`, `prompts.spec.ts`, muestra real |
| NEXO-PROMPT-706 el análisis sigue vigente | `prisma-prompt-project-repository.test.ts` (PostgreSQL), `prompt-session.test.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-707 el análisis no lee la línea | `prompt-analysis-service.test.ts`, `prompt-analysis-instructions.test.ts` |
| NEXO-PROMPT-708 teclado y lector de pantalla | `prompts.spec.ts` (nombre, estado, valor y teclas), `contrast.spec.ts` |

## Con IA real

| Prompt | Límite | Palabras de la respuesta |
|---|---|---|
| Ideas de videos | 150 | 133 |
| Hilos en Java | 400 | 412 en total; 251 sin contar el código |

- «Máximo 300 palabras» escrito por la persona pasó solo a la línea de límite.
- «Sube el límite a 500 palabras» falló la primera vez y se corrigió (ver `guided-skills-and-final-prompt-validation.md`).
- Son dos mediciones: orientan, no garantizan.

## Verificaciones

- `npx tsc --noEmit`: aprobado.
- `npm run test:coverage`: 47 archivos y 714 pruebas (648 unitarias y 66 de integración); 91,72 % de líneas.
- `npm run test:e2e`: 56 pruebas contra la versión compilada.
- Monkey: semillas 201 a 203 con 400 acciones, sin fallos.
- Revisión visual en claro y oscuro, a 1440 × 860, 1280 × 720 y 390 × 844. Con 720 px de alto, el aviso «Copiado.» puede empujar «Resumen del paso» y hay que desplazarse dentro de la hoja.

## Pendiente

- Aceptación de Andrés, en especial la retirada de la excepción de código, JSON y tablas, que contradice D-PR-003.
