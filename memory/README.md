# Memoria operativa de Nexo

Esta carpeta conserva contexto de trabajo que ayuda a Claude Code y Codex a no repetir decisiones. No sustituye las especificaciones ni los ADR.

## Reglas

- Solo registrar hechos confirmados o marcarlos explícitamente como propuesta o por verificar.
- No guardar credenciales, tokens, datos privados del Vault ni contenido académico innecesario.
- Cuando una decisión cambie, actualizar la nota y conservar la referencia a la anterior.
- El estado funcional debe vivir en `docs/` y `specs/`; aquí solo va contexto operativo.

## Archivos previstos

- `glossary.md`: términos propios de Nexo.
- `decisions-summary.md`: resumen enlazado de ADR aprobados.
- `open-questions.md`: preguntas que requieren decisión de Andrés.
- `current-state.md`: resumen operativo del estado confirmado; consultar `docs/` y `specs/` antes de usarlo como requisito.
