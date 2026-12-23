# SPEC-PROMPT-003: Respuestas por sección y borrador estructurado

**Estado:** implementada y verificada (aceptación técnica de Claude y de producto de Andrés, 2026-12-07; revisión con análisis real pendiente de SPEC-AI-001)
**Prioridad:** alta
**Versión:** 0.1
**Última actualización:** 2026-12-06
**Cambio posterior (2026-12-22):** [SPEC-UI-001](../ui/SPEC-UI-001.md) sustituye, por decisión de Andrés, la vista previa antes de guardar: al terminar, la IA reescribe el borrador y se guarda como versión nueva. El aviso de 12.000 caracteres aparece al guardar. El resto de reglas sigue vigente.
**Plan técnico y tareas:** [PROMPT-003-brief.md](../../docs/tasks/PROMPT-003-brief.md)
**Evidencia:** [prompt-draft-validation.md](../../docs/audit/prompt-draft-validation.md)

## Relación con otras especificaciones

- Implementa los pasos 4 a 6 del flujo de [SPEC-PROMPT-001](SPEC.md).
- Se apoya en [SPEC-AI-001](../ai/SPEC-AI-001.md) (análisis persistido) y en [SPEC-PROMPT-002](SPEC-PROMPT-002.md) (versiones).
- Decisión D-PR-007: las siete secciones son el contrato definitivo (ver [tablero](../../docs/product/prompt-creator-decision-board.md)).
- Puede construirse antes de la aceptación real de SPEC-AI-001, porque sus pruebas usan análisis simulados. Su aceptación visual completa requiere un análisis real.

## Problema

Nexo ya identifica qué secciones faltan, pero el usuario no puede responder esas preguntas ni convertir el resultado en un prompt estructurado. El análisis queda como información sin consecuencia.

## Objetivo

Permitir que el usuario resuelva, omita o acepte cada sección del último análisis y genere, con un paso explícito, una versión nueva del prompt estructurada en Markdown. El borrador se compone solo con contenido del prompt original y de las decisiones del usuario.

## Alcance

- Pantalla o panel de decisiones sobre el último análisis persistido de la versión activa.
- Siete secciones en orden fijo: `role`, `task`, `audience`, `context`, `tone`, `format`, `examples`.
- Por sección `complete`: mostrar el texto detectado y permitir confirmarlo o editarlo.
- Por sección `missing` o `unclear`: mostrar la pregunta y las opciones del análisis.
  - Selección de una o varias opciones.
  - Respuesta personalizada (con o sin opciones).
  - Omitir la sección.
- Estado de decisión por sección: `confirmed`, `answered`, `omitted` o `pending`.
- Persistencia de las decisiones antes de generar, para recuperar el trabajo al recargar.
- Acción explícita `Generar borrador` que crea una versión nueva con el Markdown ensamblado.
- Previsualización del Markdown antes de confirmar el guardado.
- El borrador no sustituye ni modifica la versión desde la que se analizó.
- Ajuste opcional **Extensión de la respuesta** (D-PR-003): el usuario fija un máximo de palabras para la respuesta de la IA que ejecutará el prompt (Claude, ChatGPT, Qwen u otra). Nexo lo escribe como una instrucción dentro del borrador.

## Fuera de alcance

- Reescritura con IA, técnicas, diagnóstico, variantes, ajustes libres (SPEC posterior).
- Marcadores `[DATO: ...]` y aviso al copiar (NEXO-PROMPT-007 y 012, SPEC posterior).
- Criterios de calidad observables añadidos a la salida (NEXO-PROMPT-013, SPEC posterior).
- Exportación y descarga.
- Nuevas llamadas al proveedor de IA. Esta especificación no envía datos a Anthropic.
- Re-análisis automático tras generar el borrador.
- Autenticación y filtrado por propietario.

## Actores

- Usuario propietario del proyecto.
- Aplicación Nexo (casos de uso y persistencia). No interviene ningún proveedor externo.

## Flujo principal

1. El usuario abre un proyecto cuya versión activa tiene un análisis persistido.
2. Nexo muestra las siete secciones en orden estable con su estado de decisión inicial: las `complete` como `pending` de confirmar, y las `missing` o `unclear` como `pending` de responder.
3. El usuario confirma, edita, responde u omite cada sección. Cada decisión se guarda.
4. Cuando ninguna sección está `pending`, se habilita `Generar borrador`.
5. Nexo muestra la vista previa del Markdown ensamblado.
6. El usuario confirma. Nexo crea una versión nueva, la marca activa y conserva la anterior.
7. Al recargar, las decisiones y la versión generada siguen disponibles.

## Estados y transiciones

| Estado de sección | Origen | Transiciones permitidas |
|---|---|---|
| `pending` | Estado inicial de toda sección. | → `confirmed`, `answered`, `omitted` |
| `confirmed` | El usuario acepta el texto detectado de una sección `complete`. | → `pending` (deshacer), `answered` (editar) |
| `answered` | El usuario eligió opciones y/o escribió una respuesta. | → `pending`, `omitted`, `answered` |
| `omitted` | El usuario decidió no incluir la sección. | → `pending`, `answered` |

Una sección `complete` también puede omitirse.

## Reglas de negocio

- Las siete secciones y su orden son fijos (D-PR-007). No se añaden, renombran ni reordenan en esta especificación.
- Las preguntas se presentan siempre en el orden `role → task → audience → context → tone → format → examples`.
- Una sección `answered` exige al menos una opción seleccionada o texto personalizado no vacío (sin solo espacios).
- Se permite seleccionar varias opciones. El orden de aparición en el borrador sigue el orden de las opciones del análisis, y la respuesta personalizada va al final.
- Una sección `omitted` no aparece en el borrador y no se rellena con contenido inventado.
- El borrador usa únicamente: el texto detectado (o su edición), las opciones elegidas y las respuestas personalizadas. Nexo no añade contenido propio.
- El ensamblado es determinista: las mismas decisiones producen el mismo Markdown.
- El Markdown tiene un encabezado por sección incluida, en el orden fijo. Los encabezados usan el idioma del análisis (`language`): español para `es`, inglés para `en`. Otro idioma usa inglés. *(Propuesta; ver preguntas abiertas.)*
- Generar un borrador crea una `PromptVersion` nueva. Nunca modifica versiones existentes.
- La extensión de la respuesta es opcional y se expresa en palabras, nunca en tokens. Es un entero positivo entre 50 y 5.000.
- La instrucción se añade al final de la sección `format` (o crea esa sección si estaba omitida) con una frase fija en el idioma del análisis, por ejemplo: «La respuesta no debe superar las 1000 palabras.»
- Un control separado excluye código, JSON y tablas del conteo (D-PR-003). Por defecto está activo y añade la frase «El código, el JSON y las tablas no cuentan para este límite.»
- La interfaz avisa de que los modelos cumplen los límites de palabras de forma aproximada, no exacta.
- Si no queda ninguna sección incluida (todas omitidas), no se puede generar el borrador.
- Si la versión activa cambia después del análisis, el análisis se muestra como desactualizado y no permite generar hasta que exista un análisis de la versión activa.
- Cambiar una decisión después de generar no altera versiones ya creadas.

## Errores y límites

- Si falla la persistencia de una decisión, se conserva el contenido en pantalla, se muestra un error recuperable y no se afirma que se guardó.
- Si falla la creación de la versión, las decisiones permanecen guardadas y se ofrece reintentar.
- Si no existe un análisis para la versión activa, no se muestra el panel de decisiones. Se indica que primero hay que analizar.
- Respuestas personalizadas y ediciones tienen un límite duro de **4.000 caracteres por sección**. Al superarlo se bloquea guardar la decisión y se indica cuántos caracteres sobran.
- Si el Markdown completo supera **12.000 caracteres** (aprox. 3.000 tokens), la vista previa muestra un aviso no bloqueante: los prompts largos diluyen las instrucciones. Esta cifra es una heurística por verificar.
- La extensión fuera de 50–5.000 se rechaza con un mensaje accionable.
- Doble envío de `Generar borrador` no crea dos versiones.

## Persistencia y privacidad

- Las decisiones se guardan asociadas al análisis y al proyecto. Son recuperables entre sesiones y dispositivos (D-PR-002, D-PR-006).
- La versión generada registra su origen para distinguirla de una edición manual. El esquema concreto lo define el plan técnico.
- No se envía ningún dato a un proveedor externo en este flujo.
- Los logs no contienen el texto del usuario ni el Markdown generado.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-PROMPT-301 | la versión activa tiene un análisis persistido | el usuario abre el proyecto | ve las siete secciones en el orden `role, task, audience, context, tone, format, examples`, cada una con su estado y su decisión pendiente |
| NEXO-PROMPT-302 | una sección es `missing` o `unclear` | el usuario la revisa | ve su pregunta y sus opciones del análisis, y puede elegir una o varias, escribir una respuesta propia u omitirla |
| NEXO-PROMPT-303 | una sección es `complete` | el usuario la revisa | ve el texto detectado y puede confirmarlo, editarlo u omitirlo |
| NEXO-PROMPT-304 | el usuario marca `answered` sin opción ni texto | intenta guardar la decisión | la decisión se rechaza con un mensaje accionable y el estado sigue siendo `pending` |
| NEXO-PROMPT-305 | el usuario toma una decisión | recarga la pantalla | la decisión sigue visible tal como la dejó |
| NEXO-PROMPT-306 | queda al menos una sección `pending` | observa la pantalla | `Generar borrador` está deshabilitado y se indica cuántas secciones faltan por decidir |
| NEXO-PROMPT-307 *(reemplazado por NEXO-PROMPT-603)* | ninguna sección está `pending` y hay al menos una incluida | solicita generar | ve una vista previa del Markdown antes de guardar |
| NEXO-PROMPT-308 *(reemplazado por NEXO-PROMPT-603)* | el usuario confirma la vista previa | se guarda | se crea una versión nueva activa con el Markdown mostrado y la versión anterior queda intacta |
| NEXO-PROMPT-309 | una sección está `omitted` | se genera el borrador | no aparece ni su encabezado ni contenido inventado |
| NEXO-PROMPT-310 | hay opciones elegidas y una respuesta personalizada | se genera el borrador | el contenido de la sección contiene exactamente esas opciones, en el orden del análisis, más la respuesta personalizada al final, sin texto añadido |
| NEXO-PROMPT-311 | las mismas decisiones | se genera dos veces | el Markdown resultante es idéntico |
| NEXO-PROMPT-312 | todas las secciones están `omitted` | intenta generar | la acción está bloqueada con un mensaje que explica el motivo |
| NEXO-PROMPT-313 *(reemplazado por NEXO-PROMPT-607)* | la versión activa es posterior a la versión analizada | abre el proyecto | se indica que el análisis está desactualizado y no se permite generar |
| NEXO-PROMPT-314 | falla la persistencia al guardar una decisión o la versión | ocurre el error | el usuario ve un error recuperable, conserva lo escrito y no se crea una versión parcial |
| NEXO-PROMPT-315 | el usuario hace doble clic en `Generar borrador` | se procesa | se crea una sola versión |
| NEXO-PROMPT-317 | el usuario escribe más de 4.000 caracteres en una sección | intenta guardar la decisión | se bloquea, se indica el exceso y el texto se conserva |
| NEXO-PROMPT-318 | el Markdown supera 12.000 caracteres | ve la vista previa | aparece un aviso no bloqueante y puede continuar |
| NEXO-PROMPT-319 *(reemplazado por SPEC-PROMPT-007)* | el usuario fija una extensión de 1000 palabras | se genera el borrador | la sección `format` termina con la frase fija de máximo 1000 palabras en el idioma del análisis |
| NEXO-PROMPT-320 *(reemplazado por SPEC-PROMPT-007)* | no se fija extensión | se genera el borrador | no aparece ninguna instrucción de longitud |
| NEXO-PROMPT-321 *(reemplazado por SPEC-PROMPT-007)* | el usuario introduce un valor fuera de 50–5.000 o no entero | confirma | se rechaza con un mensaje accionable y el resto de decisiones se conserva |
| NEXO-PROMPT-322 *(reemplazado por SPEC-PROMPT-007)* | la excepción de código, JSON y tablas está activa o inactiva | se genera el borrador | la frase de excepción aparece solo cuando está activa |
| NEXO-PROMPT-316 | se inspeccionan dependencias y logs | se ejecuta el flujo completo | no hay llamadas a proveedores de IA ni texto del usuario en los logs, y la presentación no accede a Prisma directamente |

## Dependencias

- Análisis persistido y ligado a una versión (SPEC-AI-001, ya implementado con pruebas simuladas).
- Versiones inmutables (SPEC-PROMPT-002).
- Decisión de Andrés sobre el ensamblado determinista frente a reescritura con IA (ver abajo).

## Preguntas abiertas

1. *(Resuelta por Andrés: aprobado)* **Ensamblado sin IA.** Esta spec propone que el borrador sea un ensamblado determinista, sin llamada al proveedor. Ventaja: coste cero, repetible y sin riesgo de invención. Coste: el resultado es una lista de secciones, no una redacción pulida. La redacción fluida pasaría a la SPEC de reescritura. *(Propuesta, requiere decisión de Andrés.)*
2. *(Resuelta por Andrés)* Idioma de los encabezados: `es`, `en` y, para otro idioma, inglés. La edición de una sección `complete` pasa a `answered`.
3. *(Resuelta por Andrés)* Aviso a 12.000 caracteres, rango de extensión 50–5.000 y solo «máximo N» en esta versión.

## Notas de implementación (propuesta, las fija el plan técnico)

- Un caso de uso por acción: guardar decisión, previsualizar, generar.
- El ensamblado es una función de dominio pura, probada con ejemplos fijos.
- Nuevo origen de versión (por ejemplo `guided`), con migración reversible.
- Tabla para decisiones por análisis y sección, con restricción de unicidad `(analysis, section)`.
- La idempotencia de `Generar borrador` se resuelve con restricción en base de datos, no solo en la interfaz.
