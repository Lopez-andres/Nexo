# Validación de SPEC-PROMPT-005

**Estado:** implementación verificada con respuestas simuladas; revisión técnica de Claude y aceptación con proveedor real pendientes.
**Fecha:** 2026-12-14
**Entorno de navegador:** localhost con proyecto ficticio `NEXT-002 mejora ficticia` y servidor HTTP Anthropic falso local.
**Persistencia:** base de desarrollo local; no se enviaron solicitudes a Anthropic real.

## Evidencia por criterio

| Criterio | Evidencia | Resultado y límite |
|---|---|---|
| NEXO-PROMPT-501 | `tests/unit/application/prompt-improvement-service.test.ts`; `tests/unit/domain/prompt-improvement.test.ts`; `tests/integration/anthropic-http.test.ts`; navegador | Hallazgo por severidad, evidencia literal y sugerencia; no se muestra ni se acepta puntaje. Sin versión nueva. |
| NEXO-PROMPT-502 | pruebas de parser, servicio e integración HTTP falsa; navegador | Se limita a cuatro técnicas; en navegador se mostraron dos recomendaciones del mock. |
| NEXO-PROMPT-503 | prueba de servicio y solicitud HTTP simulada; navegador | Dos técnicas seleccionadas viajaron juntas en una operación y abrieron una propuesta única. |
| NEXO-PROMPT-504 | pruebas de parser/servicio e integración; navegador | El selector permite 2–5; el mock generó tres variantes etiquetadas. |
| NEXO-PROMPT-505 | navegador y pruebas de servicio | Elegir una variante abrió vista previa; al descartarla el historial siguió en dos versiones. |
| NEXO-PROMPT-506 | prueba de servicio y test HTTP falso; navegador | El ajuste escrito se envió como parámetro y produjo una vista previa. La calidad semántica no se puede certificar con mock. |
| NEXO-PROMPT-507 | pruebas de servicio y workspace en navegador | Una confirmación creó v2 como `guiada`; v1 se conservó sin cambios. |
| NEXO-PROMPT-508 | pruebas de servicio y workspace en navegador | Diagnóstico, recomendaciones, variantes y propuestas no cambiaron las versiones antes de confirmar o al descartar. No se guardan en tablas. |
| NEXO-PROMPT-509 | `tests/unit/app/prompt-improvement-handlers.test.ts`; `tests/integration/anthropic-http.test.ts` | JSON inválido y HTTP 429 no crean versiones; los logs de prueba no contienen texto fuente ni key ficticia. |
| NEXO-PROMPT-510 | pruebas de servicio y `tests/unit/app/prompt-improvement-handlers.test.ts` | La escritura usa `appendVersionAfter`; un origen obsoleto se rechaza con mensaje recuperable. |
| NEXO-PROMPT-511 | revisión de adaptador, handlers, pruebas de arquitectura existentes, fake HTTP | La acción se inicia por controles explícitos. El proveedor entrega JSON; no se solicita razonamiento privado. Las trazas solo usan tipo/nombre de error o estado HTTP. No hubo dependencia ni cambio de esquema. |

## Verificaciones ejecutadas

- `npm run typecheck`: aprobado.
- `npm test`: 21 archivos, 266 pruebas aprobadas.
- `npm run test:integration`: 7 archivos, 53 pruebas aprobadas; Anthropic se atendió con `tests/support/fake-anthropic-server.ts`.
- `npm run build`: aprobado.
- Navegador local: diagnóstico, selección/aplicación conjunta, preview, confirmación, variantes, preview de variante, ajuste libre y descarte; la versión no confirmada no persistió.
- Revisión visual manual de la vista del panel en viewport móvil.
- `git diff --check`: aprobado en la revisión final.

## Límites

- No se llamó al proveedor Anthropic real; faltan aceptación de calidad semántica y manejo observado de su salida en producción.
- La revisión visual fue manual y puntual; no sustituye una auditoría completa de accesibilidad ni de resoluciones.
- El entorno sigue sin autenticación por propietario, una limitación ya documentada del producto.
