# ADR-008: Un solo texto vigente por prompt

**Estado:** Aprobada (Andrés, 2026-12-22)
**Fecha:** 2026-12-22
**Decisores:** Andrés (producto), Claude (arquitectura)

## Contexto

Las versiones son inmutables desde SPEC-FOUNDATION-001. Andrés decidió el 2026-12-22 que cada prompt conserve solo su último texto. La base local tiene 13 prompts y 24 versiones, y los análisis apuntan a la versión que leyeron con una clave foránea.

## Decisión

- Guardar actualiza la última fila de `prompt_versions`: cambia `content` y `source` y suma uno a `number`, en una transacción que bloquea el prompt y comprueba el número esperado. `number` pasa a ser un contador interno de revisión que evita sobrescrituras entre pestañas; nunca se muestra.
- `prompt_analyses` recibe la columna `source_number`, con el número que tenía el texto al analizarlo. La migración la rellena desde la versión enlazada. Sin ella, al actualizar la misma fila un análisis viejo parecería vigente.
- Las filas anteriores no se borran ni se consultan.
- Se conservan 10 prompts por persona. Al crear uno se borran, en la misma transacción, los que quedan fuera por actividad, con sus versiones, análisis, decisiones y ajustes. Las creaciones de una misma persona se serializan bloqueando su fila de `users`: dos creaciones simultáneas no pueden dejar 11.
- `updated_at` del prompt es su última actividad (crear, editar o analizar): ordena el historial y decide qué se borra. La migración la rellena con la última versión o análisis.
- `base_text` conserva el prompt original y la reescritura lo lee desde ahí.

## Opciones consideradas

| Opción | Complejidad | Coste | Mantenimiento | Riesgo |
|---|---|---|---|---|
| **A. Actualizar la última fila (elegida)** | Media | Una columna nueva | Bajo | El texto anterior no se recupera, que es lo que se pidió |
| B. Seguir añadiendo filas y mostrar solo la última | Baja | Con guardado automático crece sin límite | Medio | Guarda textos que la persona cree descartados |
| C. Mover el texto a `prompt_projects` y borrar `prompt_versions` | Alta | Migración destructiva | El más bajo | Pérdida irreversible de datos |

## Trade-offs

Se pierde el historial a cambio de una experiencia más simple. `Deshacer` cubre el último cambio de la IA mientras el prompt esté abierto. El nombre `prompt_versions` queda impreciso; cambiarlo no aporta a la persona y agranda la migración.

## Consecuencias

- El puerto deja de garantizar versiones inmutables: cambian su contrato y sus pruebas.
- SPEC-EVAL-001 (propuesta) comparaba versiones y tendrá que replantearse.
- El límite de 10 borra datos de forma definitiva. Se aplica solo al crear, nunca al leer ni al arrancar.
- Volver a tener historial exigiría guardar filas nuevas desde ese momento; lo sobrescrito no se recupera.

## Requisitos afectados

NEXO-FOUNDATION-003 y 004; NEXO-PROMPT-203 a 206, 307, 308, 313, 402, 403, 405, 507 y 510; NEXO-UI-003, 007, 008 y 009. Nuevos: NEXO-PROMPT-601 a 607, 614 y 615.

## Acción pendiente

Borrar las filas antiguas de los prompts que se conservan es una decisión aparte e irreversible.
