# Validación del análisis estructurado de prompts

## Revalidación de NEXT-001 — 2026-12-14

En el checkout de `codex/next-001`, el servidor HTTP simulado y su integración se revisaron. Con PostgreSQL local iniciado mediante Docker Compose, las 50 pruebas de integración pasaron, incluidas las pruebas HTTP simuladas y de persistencia. También pasaron `npm run typecheck`, `npm test` (17 archivos, 233 pruebas) y `npm run build`. Esta revalidación no comprueba una llamada real al proveedor ni completa el recorrido visual en Chrome; esos límites siguen vigentes.

## Ejecución con servidor HTTP simulado — 2026-12-07

El servidor de `tests/support/fake-anthropic-server.ts` usa respuestas prefijadas y no registra cuerpos ni credenciales. La prueba de timeout emplea un cliente SDK con espera corta y sin reintentos; el adaptador de aplicación conserva 60 segundos por intento y los reintentos del SDK. Los resultados simulados no prueban la calidad del proveedor real.

| Criterio | Estado | Evidencia y límites |
|---|---|---|
| NEXO-AI-001 | Comprobado con servidor simulado | Pruebas de dependencias de dominio y presentación; el SDK está en infraestructura. |
| NEXO-AI-002 | Comprobado con servidor simulado | La respuesta HTTP se persistió en PostgreSQL asociada a la versión exacta; falta recorrido visual y llamada real. |
| NEXO-AI-003 | Por verificar con API real | El validador acepta siete secciones del fixture; falta mostrar la respuesta simulada en Chrome y verificar la real. |
| NEXO-AI-004 | Por verificar con API real | Las preguntas y opciones proceden del fixture; falta verificar una respuesta real. |
| NEXO-AI-005 | Por verificar con API real | Un fixture prefijado no demuestra que el proveedor real evite inventar información. |
| NEXO-AI-006 | Comprobado con servidor simulado | JSON inválido y esquema inválido rechazados por servicio sin persistir; versión conservada. |
| NEXO-AI-007 | Comprobado con servidor simulado | 401, 429, 500 y timeout normalizados; versión conservada y sin análisis nuevo. |
| NEXO-AI-008 | Comprobado con servidor simulado | Prueba de instrucciones y contrato descarta petición de cadena de pensamiento. |
| NEXO-AI-009 | Por verificar con API real | La prueba HTTP recupera el análisis desde PostgreSQL; falta recargarlo en Chrome y con proveedor real. |
| NEXO-AI-010 | Por verificar con API real | Pruebas de logs del adaptador; falta inspección de los logs durante el recorrido completo en Chrome. |

T5: en `src/`, `tests/` y `docs/` no se encontró una comprobación ejecutable que exija `x-api-key`. La prueba HTTP confirma que el SDK instalado envía `Authorization: Bearer` con la credencial ficticia, sin registrar su valor. La comprobación externa original no fue localizada.

Chrome abrió la ruta local, pero la ventana no expuso el contenido del formulario durante esta ejecución; el servidor respondió HTTP 200. El flujo visual de analizar, persistir y recargar queda pendiente. No se modificó el estado de la especificación.

Verificaciones de esta ejecución: `npm run typecheck` y `npm run build` aprobados; `npm test`, 17 archivos y 233 pruebas aprobados; `npm run test:integration`, 7 archivos y 50 pruebas aprobados; `git diff --check` aprobado.

**Fecha:** 2026-11-14
**Especificación:** `SPEC-AI-001`
**Revisor:** Codex

## Resultado actual

La implementación técnica está presente y las pruebas simuladas pasan, pero la especificación no
se marca todavía como implementada: no se ha ejecutado una llamada real a Anthropic por falta de
una API key configurada.

## Comprobaciones ejecutadas por Codex

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | Pasa |
| `npm test` | Pasa: 12 archivos, 200 pruebas |
| `npm run test:integration` | Pasa: 5 archivos, 33 pruebas contra PostgreSQL |
| `npm run build` | Pasa |
| Revisión de capas | El SDK de Anthropic queda en `src/infrastructure/ai`; el dominio y la UI usan puertos/casos de uso |
| Revisión de secretos | No se encontraron credenciales reales; las pruebas usan valores ficticios |
| Revisión visual en Chrome sin API key | Pasa: muestra error accionable, conserva el prompt y no persiste análisis falso |
| `git diff --check` | Pasa |

## Evidencia funcional observada

- El workspace muestra `Analizar prompt` y explica que el contenido se envía a Anthropic solo al
  pulsar la acción.
- Sin configuración, el mensaje indica definir `ANTHROPIC_API_KEY` y `ANTHROPIC_MODEL`.
- La operación no modifica la versión activa ni crea un análisis cuando falta configuración.
- El contrato exige siete secciones en orden estable, valida estados, preguntas, texto y opciones.
- Los errores normalizados no incluyen prompt, respuesta completa ni API key.
- La instrucción del adaptador usa criterios observables y no solicita cadena de pensamiento.

## Pendientes de aceptación

1. Definir localmente un modelo y una API key de Anthropic sin incorporarlos al repositorio.
2. Ejecutar un análisis real con un prompt no sensible.
3. Confirmar que la respuesta real cumple el esquema y que las secciones faltantes no inventan datos.
4. Repetir la revisión visual completa con el resultado persistido.
5. Corregir o retirar la comprobación externa que esperaba `x-api-key`; el SDK instalado usa
   `Authorization: Bearer` para la credencial configurada.
6. Revisar el log del servidor después de la configuración para confirmar que no aparecen prompts.

## Riesgos conocidos

- Un rechazo del proveedor se normaliza como respuesta inválida; todavía no existe un fallback
  específico para refusals.
- La configuración por entorno es solo para esta primera integración; todavía no existe conexión
  de proveedores por usuario.
- `ANTHROPIC_BASE_URL` permite HTTP para pruebas locales; no debe usarse con una API key real fuera
  de un entorno controlado.
