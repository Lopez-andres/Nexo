# SPEC-PROMPT-005: Diagnóstico, técnicas, variantes y ajuste libre

**Estado:** implementada; revisión técnica de Claude con correcciones (2026-12-21, `docs/audit/next-002-review.md`); pendiente aceptación con proveedor real
**Prioridad:** alta
**Versión:** 1.0
**Última actualización:** 2026-12-14

**Cambio posterior (2026-12-22):** [SPEC-UI-001](../ui/SPEC-UI-001.md) retira de la interfaz Diagnóstico, Técnicas y Variantes; queda «Ajuste libre». El dominio, el servicio y las acciones se conservan y sus criterios se prueban sin interfaz.

## Relación con otras especificaciones

- Se apoya en `SPEC-PROMPT-002` para versiones y guardado.
- Usa el proveedor configurado según `SPEC-AI-001` y su puerto `AiProvider`.
- Continúa el borrador de `SPEC-PROMPT-003` y la exportación de `SPEC-PROMPT-004`.
- Prepara casos de evaluación de `SPEC-EVAL-001`.

## Problema y objetivo

El workspace permite estructurar un prompt, pero aún no ofrece diagnóstico asistido, técnicas recomendadas, variantes ni ajuste libre. El usuario podrá pedir cada operación explícitamente, revisar su resultado y confirmar una propuesta para crear una nueva versión sin alterar las anteriores.

## Evidencia y decisiones aprobadas

- El artefacto recuperado mostraba hallazgos por nivel, hasta cuatro técnicas recomendadas, hasta cinco variantes y un ajuste libre. Es evidencia del artefacto, no una decisión automática para Nexo.
- Andrés aprobó: (1) recomendar hasta cuatro técnicas y generar de dos a cinco variantes; (2) combinar juntas las técnicas seleccionadas en una sola propuesta y una sola versión al confirmarla; (3) diagnosticar por severidad y evidencia, sin puntaje; (4) guardar únicamente las versiones que el usuario confirma.
- “Piensa paso a paso” queda excluido por D-PR-004.

## Alcance

- Operar únicamente sobre la versión activa guardada, en respuesta a una acción explícita.
- Diagnosticar con hallazgos `high`, `medium` o `low`, evidencia literal, problema y sugerencia. No producir puntaje global.
- Recomendar de cero a cuatro técnicas con identificador, nombre, propósito e instrucción concreta.
- Permitir seleccionar una o más técnicas recomendadas y combinarlas en una única solicitud de aplicación; mostrar una propuesta revisable.
- Generar entre dos y cinco variantes con enfoques distintos y contenido completo; permitir elegir una sin guardarla.
- Recibir una instrucción de ajuste libre y mostrar una propuesta revisable.
- Mostrar cada salida y la versión de origen antes de permitir confirmarla.
- Solo la confirmación explícita crea una versión nueva y activa. Cada confirmación crea exactamente una versión; el historial previo permanece inmutable.
- Diagnósticos, recomendaciones, variantes, propuestas no confirmadas y propuestas descartadas viven solo en el estado transitorio de la sesión y no se escriben en base de datos.
- Rechazar confirmaciones basadas en una versión que ya dejó de ser activa; explicar que se debe revisar el contenido actual.
- Ante fallos, preservar el texto editado y mostrar un error recuperable.
- No solicitar razonamiento privado ni registrar prompts, respuestas o credenciales.

## Fuera de alcance

- Puntajes, clasificación comparativa automática o ejecución de casos (SPEC-EVAL-001).
- Modificar o eliminar versiones existentes, guardar automáticamente o conservar resultados descartados.
- Herramientas ejecutables, código generado o conexión de proveedores por usuario (ADR-006 pendiente).
- Crear marcadores `[DATO: …]`; su detección y salida incompleta se rigen por `SPEC-PROMPT-004`.

## Contratos de salida

- **Hallazgo:** `{ severity: "high" | "medium" | "low", evidence: string, issue: string, suggestion: string }`. La evidencia debe ser un fragmento literal no vacío del prompt de entrada.
- **Técnica:** `{ id: string, name: string, purpose: string, instruction: string }`; máximo cuatro.
- **Variante:** `{ id: string, approach: string, content: string }`; entre dos y cinco.
- **Propuesta:** `{ content: string, changeSummary: string }`.
- Todas las salidas se validan en la aplicación antes de mostrarse. Respuesta inválida no genera propuesta confirmable.

## Flujo

1. El usuario selecciona Diagnosticar, Recomendar técnicas, Generar variantes o Ajuste libre.
2. Nexo toma la versión activa persistida como origen y envía solo el contenido necesario para esa solicitud.
3. Nexo valida la respuesta y la presenta vinculada al número de versión de origen. Ningún resultado intermedio se persiste.
4. Para técnicas, el usuario selecciona recomendaciones y Nexo solicita una propuesta combinada en una sola operación. Para variantes, elige una para previsualizarla. El ajuste libre recibe una instrucción escrita.
5. El usuario puede descartar o confirmar la propuesta. Descartar no modifica proyecto ni historial; confirmar crea una versión nueva de origen `guided` y vuelve a cargar el workspace.
6. Si la versión activa cambió, se rechaza la confirmación obsoleta y se preservan en el cliente los textos del usuario.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-PROMPT-501 | existe una versión activa guardada | el usuario solicita diagnóstico | ve hallazgos estructurados por severidad, con evidencia literal y sugerencia, sin puntaje ni versión nueva |
| NEXO-PROMPT-502 | se solicitan técnicas | el proveedor responde | se muestran como máximo cuatro técnicas validadas y ligadas a la versión de origen |
| NEXO-PROMPT-503 | el usuario selecciona una o más técnicas | solicita aplicarlas | se combinan en una sola solicitud y ve una propuesta revisable |
| NEXO-PROMPT-504 | el usuario solicita variantes | termina la generación | ve de dos a cinco variantes completas con enfoque |
| NEXO-PROMPT-505 | hay variantes disponibles | el usuario elige una | ve su vista previa sin guardado automático |
| NEXO-PROMPT-506 | el usuario escribe un ajuste libre | termina la generación | ve una propuesta revisable que atiende la instrucción |
| NEXO-PROMPT-507 *(reemplazado por NEXO-PROMPT-603)* | existe una propuesta y su origen sigue activo | el usuario la confirma | se crea exactamente una versión guiada; la anterior permanece intacta |
| NEXO-PROMPT-508 | existe cualquier resultado temporal | el usuario lo descarta o abandona | no cambia el proyecto ni el historial y el resultado no se persiste |
| NEXO-PROMPT-509 | el proveedor falla o devuelve un contrato inválido | termina la acción | se informa un error recuperable; no hay versión nueva y el texto del usuario sigue disponible |
| NEXO-PROMPT-510 | cambió la versión activa desde la solicitud | el usuario confirma | se rechaza el guardado obsoleto y se explica cómo revisar la versión actual |
| NEXO-PROMPT-511 | se inspeccionan las solicitudes, logs y dependencias | se usan estas acciones | cada llamada requiere acción explícita, no solicita razonamiento privado, no registra contenido o credenciales y no añade dependencias |

## Dependencias y límites técnicos

- Reutilizar el puerto existente `AiProvider` y la escritura condicional `appendVersionAfter`.
- La base existente ya permite `source = guided`; se usa para propuestas confirmadas sin migración.
- No se agrega persistencia para diagnósticos o propuestas transitorias ni se incorporan dependencias.
- Las verificaciones HTTP usan exclusivamente el servidor Anthropic falso. La aceptación con el servicio real queda pendiente.
