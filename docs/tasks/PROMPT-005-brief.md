# Plan técnico y tareas: SPEC-PROMPT-005

**Estado:** aprobado por Andrés junto con la especificación (2026-12-14)
**Alcance:** diagnóstico, recomendaciones/aplicación de técnicas, variantes y ajuste libre, siempre con vista previa y confirmación.

## Decisiones de implementación

- La capa de aplicación depende de `AiProvider`; el adaptador Anthropic traduce el puerto al SDK ya instalado. Cada acción usa una instrucción estructurada con salida JSON que valida el dominio.
- Los resultados intermedios se guardan solo en estado React de la vista abierta. No se crean tablas, registros de análisis ni almacenamiento de borradores.
- La confirmación escribe con `PromptProjectRepository.appendVersionAfter`, el número de la versión de origen y `source: "guided"` (origen ya permitido por el esquema). Una versión activa distinta produce conflicto.
- Las técnicas seleccionadas se serializan en una sola solicitud de aplicación, que devuelve una única propuesta. No hay operaciones en cascada.
- El error normalizado y los registros incluyen tipo de error/código HTTP, nunca solicitud, respuesta, credencial ni contenido personal.
- Las pruebas del proveedor usan el servidor falso HTTP existente. No se hace ninguna llamada a Anthropic real.

## Tareas trazables

| Tarea | Criterio(s) | Trabajo | Evidencia de aceptación |
|---|---|---|---|
| T1. Contratos y validación | 501–506, 509 | Tipos para hallazgos, técnicas, variantes y propuestas; validadores acotados que exigen evidencia literal, límites y contenido no vacío | Pruebas unitarias de salidas válidas, límites, evidencia y datos inválidos |
| T2. Adaptador del proveedor | 501–506, 509, 511 | Implementar `AiProvider` Anthropic sobre el SDK existente; errores seguros y configuración diferida | Pruebas unitarias más integración HTTP con el fake; revisar cuerpo, errores y logs |
| T3. Casos de uso | 501–510 | Operaciones contra versión activa, resultados transitorios, propuesta combinada, selección de variantes, ajuste libre y confirmación condicional | Pruebas unitarias de origen, cero persistencia antes de confirmar, una versión por confirmación, historial inmutable y conflicto obsoleto |
| T4. Acciones de servidor | 501–511 | Validar entradas no confiables, traducir errores y mantener proveedor/credenciales en servidor | Pruebas de handlers para entradas inválidas, errores y éxito |
| T5. Interfaz | 501–510 | Panel accesible para iniciar acciones, leer salidas, seleccionar técnicas/variantes, editar ajuste, previsualizar, confirmar y descartar | Verificación en navegador de flujo completo y estado recuperable; no cambia historial hasta confirmar |
| T6. Auditoría y documentación | 501–511 | Registrar evidencia por criterio, privacidad, dependencias y aceptación pendiente con proveedor real | `docs/audit/prompt-improvement-validation.md`, typecheck, suites unit/integración, build y revisión de diff |

## Verificaciones

1. `npm run typecheck`
2. `npm test`
3. `docker compose up -d --wait db` y `npm run test:integration` (solo servidor falso para Anthropic)
4. `npm run build`
5. Verificación manual en navegador local con proyecto ficticio y respuesta del proveedor falso; confirmar que diagnósticos/propuestas no crean versiones y que confirmar crea una sola.
6. `git diff --check` y revisión de seguridad, privacidad, rendimiento y mantenibilidad.

No se cambiará el esquema ni se añadirán dependencias. No se hará push ni merge. La aceptación real del proveedor se mantiene pendiente.
