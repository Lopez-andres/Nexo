# Validación del análisis estructurado de prompts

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
