# Revisión técnica de NEXT-002 (SPEC-PROMPT-005)

**Fecha:** 2026-12-21
**Rama:** `codex/next-002`
**Herramientas:** revisión de código por ángulos, SonarQube 26.12 Community, Vitest con cobertura.

## Defectos corregidos

| Defecto | Riesgo con un modelo real | Corrección | Pruebas |
|---|---|---|---|
| Las mejoras pedían JSON en texto libre, sin salida estructurada | Respuestas con ```` ```json ```` o texto añadido fallaban como "formato no válido" | Cada operación envía su esquema por `output_config`; además se acepta JSON dentro de un bloque de código | `anthropic-ai-provider.test.ts`, `prompt-improvement.test.ts`, integración HTTP |
| Tope fijo de 8000 tokens de salida | Cinco variantes de un prompt mediano se truncaban siempre | Tope estimado por operación, longitud y número de variantes, hasta 20 000; si no cabe se avisa sin llamar al proveedor; `max_tokens` tiene mensaje propio | `prompt-improvement-service.test.ts`, handlers, integración HTTP |
| Un hallazgo sin evidencia exacta anulaba todo el diagnóstico | Comillas, espacios o "…" del modelo dejaban al usuario sin diagnóstico | Se descartan solo los hallazgos inválidos; la evidencia se compara normalizada; un puntaje enviado se ignora | `prompt-improvement.test.ts` |

Las 12 pruebas nuevas fallan sin las correcciones y pasan con ellas.

## SonarQube

| Métrica | Antes | Después |
|---|---|---|
| Bugs | 1 | 0 |
| Vulnerabilidades / hotspots | 0 / 0 | 0 / 0 |
| Code smells | 9 | 2 |
| Duplicación | 0 % | 0 % |
| Quality gate | Aprobado | Aprobado |

Corregido: expresiones regulares con retroceso (ReDoS) en `export.ts` y `prompt-improvement.ts`, y el `map(parseSection)` señalado como bug. Ignorado con justificación: "archivo sin pruebas" en los archivos que ejecutan suites de contrato.

Quedan: etiqueta sin texto accesible estático en `improvement-panel.tsx` (el texto es dinámico) y la expresión de correo de `src/domain/user.ts` (anterior a esta rama).

## Verificaciones

- `npm run typecheck`: aprobado.
- `npm run test:coverage`: 29 archivos, 337 pruebas (unitarias e integración con PostgreSQL), mínimos de cobertura cumplidos.
- `npm run build`: aprobado.

## Pendiente para aceptar SPEC-PROMPT-005

Recorrido con API key real (diagnóstico, técnicas, variantes, ajuste y confirmación) y pruebas de interfaz.
