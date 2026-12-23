# SPEC-PROMPT-004: Copiar y descargar una versión

**Estado:** implementada y aceptada técnicamente por Claude (revisión de NEXT-001, 2026-12-14)
**Prioridad:** alta
**Versión:** 0.1
**Última actualización:** 2026-12-14
**Plan técnico y tareas:** [PROMPT-004-brief.md](../../docs/tasks/PROMPT-004-brief.md)

## Problema

El espacio de trabajo permite guardar versiones, pero todavía no permite reutilizar la versión activa fuera de Nexo.

## Objetivo

Permitir copiar el texto exacto de la versión activa al portapapeles y descargarlo como archivo Markdown. Si contiene marcadores `[DATO: …]`, la persona debe elegir entre volver a completarlo mediante edición manual o continuar dejando claro que la salida está incompleta.

## Alcance

- Acciones `Copiar versión activa` y `Descargar .md` en el espacio de trabajo.
- La fuente de ambas acciones es la última versión guardada, no cambios aún sin guardar en el editor.
- Copia exacta del contenido, sin encabezados, formato añadido, normalización ni llamadas a IA.
- Descarga UTF-8 con extensión `.md` y nombre basado en el proyecto y el número de versión.
- Detección de marcadores `[DATO: …]` antes de copiar o descargar.
- Aviso con opciones para editar primero, confirmar la salida incompleta o cancelar.
- La edición manual sigue el flujo existente de guardar como una versión nueva; después se copia o descarga la nueva versión activa.
- Estados accesibles de éxito y error para la operación de copiar o descargar.

## Fuera de alcance

- Generar marcadores (`NEXO-PROMPT-012`), sustituirlos automáticamente o interpretar su contenido.
- Reescritura con IA, cambios de versión/esquema, historial de exportaciones o llamadas a proveedores.
- Copiar cambios sin guardar o alterar el contenido de cualquier versión.

## Actores

- Usuario propietario del proyecto.
- Aplicación Nexo, que lee la versión activa ya cargada en el espacio de trabajo.

## Flujo principal

1. La persona selecciona copiar o descargar la versión activa.
2. Nexo inspecciona el texto guardado para detectar uno o más tokens con la forma `[DATO: …]`.
3. Si no hay marcadores, copia el texto exacto o descarga ese texto como `.md`.
4. Si hay marcadores, Nexo muestra un aviso antes de ejecutar la acción.
5. La persona puede ir al editor y guardar el contenido completado como una versión manual nueva, confirmar la acción solicitada con los marcadores, o cancelar.
6. La persona recibe un estado de éxito o un error recuperable.

## Estados y transiciones

| Estado | Transición |
|---|---|
| Listo | Copiar/descargar sin marcadores → operación solicitada. |
| Aviso de incompleto | Confirmar → operación solicitada con texto intacto; editar → editor; cancelar → listo. |
| Copiando | Éxito → listo con confirmación; error → listo con error y texto preservado. |
| Descargando | El navegador inicia la descarga → listo con confirmación. |

## Reglas de negocio

- La fuente es siempre `active.content` (la versión guardada más reciente). El editor puede tener otro borrador; el aviso permanente de las acciones indica que esos cambios no guardados no se incluyen.
- El texto copiado y el contenido del archivo coinciden carácter por carácter con la versión activa. No se agrega título, fence, salto de línea ni otro contenido.
- Se detecta cada token cerrado que empieza por `[DATO:` sin distinguir mayúsculas y minúsculas y termina en `]`; el contenido interior no se intenta validar ni completar.
- Si existe al menos un marcador, ninguna acción de salida ocurre hasta que la persona elija confirmar o cancelar. Ir a editar cierra el aviso, enfoca el editor y explica que debe guardar una versión nueva antes de volver a exportar.
- La confirmación ejecuta únicamente la acción que originó el aviso (copiar o descargar) y conserva literalmente los marcadores.
- El nombre descargado es `<nombre-seguro-del-proyecto>-v<N>.md`. Se reemplazan separadores de ruta, caracteres de control y caracteres no válidos del nombre de archivo por `-`, se compactan espacios y guiones, se eliminan puntos/guiones en los extremos y, si queda vacío, se usa `prompt`. El número es el de la versión activa.
- Copiar no modifica el proyecto, las versiones ni el portapapeles si se cancela. Descargar no modifica el proyecto ni las versiones.
- La interfaz comunica que solo se exporta la versión activa guardada.

## Errores y límites

- Si el navegador deniega el acceso al portapapeles o falla la operación, Nexo muestra un error accionable y señala la versión del historial que puede copiarse manualmente.
- No se afirma que la copia terminó hasta que `navigator.clipboard.writeText` resuelve.
- Descargar usa las capacidades del navegador y no requiere conexión externa.
- No se procesa ni transforma el contenido según su tamaño.

## Persistencia y privacidad

- No se crea persistencia adicional ni se modifica el esquema.
- El navegador procesa el contenido localmente para copiarlo o descargarlo; no se envía a IA ni a otros servicios.
- No se registran el prompt, los marcadores ni el contenido descargado en logs.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-PROMPT-401 | hay una versión activa sin marcadores | selecciona `Copiar versión activa` | el portapapeles recibe exactamente su contenido guardado y aparece confirmación accesible |
| NEXO-PROMPT-402 *(reemplazado por NEXO-PROMPT-613)* | hay una versión activa | selecciona `Descargar .md` | el navegador descarga un `.md` UTF-8 con el contenido exacto y el nombre seguro incluye el número activo |
| NEXO-PROMPT-403 *(reemplazado por NEXO-PROMPT-613)* | el editor tiene cambios sin guardar | copia o descarga | se usa el contenido de la versión activa guardada y la interfaz lo indica |
| NEXO-PROMPT-404 | la versión activa incluye uno o más marcadores `[DATO: …]` | selecciona copiar o descargar | la operación se detiene y el aviso ofrece editar, confirmar la acción incompleta o cancelar |
| NEXO-PROMPT-405 *(reemplazado por NEXO-PROMPT-613)* | se muestra el aviso de marcadores | elige editar | se enfoca el editor, no se ejecuta la salida y guardar crea una nueva versión manual con el texto editado |
| NEXO-PROMPT-406 | se muestra el aviso de marcadores | confirma copiar o descargar | se ejecuta solo esa acción con el texto exacto, incluidos los marcadores, sin modificarlos |
| NEXO-PROMPT-407 | se muestra el aviso de marcadores | cancela | no se escribe al portapapeles, no se inicia descarga ni se altera el historial |
| NEXO-PROMPT-408 | el navegador rechaza la escritura al portapapeles | copia | se muestra un error accesible y se indica la versión guardada que puede copiarse manualmente |
| NEXO-PROMPT-409 | se revisan dependencias, red y persistencia | se ejecutan ambas acciones | no hay dependencias nuevas, cambios de esquema, llamadas de IA, envío externo ni persistencia adicional |

## Dependencias

- Versión activa e inmutable de `SPEC-PROMPT-002`.
- Edición manual y guardado no destructivo de `SPEC-PROMPT-002`.
- Portapapeles y descargas del navegador moderno.

## Preguntas abiertas

Ninguna para este alcance.

## Notas de implementación

- Mantener la lógica de navegador en `PromptWorkspaceView`; no añadir caso de uso de servidor porque copiar/descargar no requiere persistencia.
- Compartir detector de marcadores y nombre seguro mediante funciones puras para cubrirlos con pruebas unitarias.
- Validar los flujos de botones, aviso y accesibilidad en navegador con datos de prueba; no usar texto personal.
