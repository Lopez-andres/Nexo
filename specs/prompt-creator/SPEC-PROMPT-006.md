# SPEC-PROMPT-006: Un solo texto por prompt, título con sentido y mejores técnicas

**Estado:** aprobada (Andrés, 2026-12-22), implementada y verificada con proveedor simulado; pendiente la muestra con IA real y la aceptación de Andrés. Evidencia: `docs/audit/guided-skills-and-final-prompt-validation.md`
**Prioridad:** alta
**Versión:** 1.0
**Última actualización:** 2026-12-22

Interfaz en [SPEC-UI-002](../ui/SPEC-UI-002.md). Decisión técnica en `docs/architecture/ADR-008-single-current-text.md`.

## Problema

Guardar versiones estorba. La persona quiere moldear un texto y quedarse con el último. Además, las opciones y la reescritura no eligen la técnica según el tipo de tarea.

## Decisiones de Andrés (2026-12-22)

- La persona moldea el prompt como quiera y, al salir, queda guardada la última versión como la única.
- Se guardan únicamente los últimos 10 prompts.

## Alcance

- Un texto vigente por prompt, que se guarda solo.
- Deshacer el último cambio de la IA mientras el prompt siga abierto.
- Título de pocas palabras escrito por la IA.
- Técnicas de prompt engineering en el análisis, las opciones y la reescritura.
- Límite de 10 prompts guardados.

## Fuera de alcance

- Historial de cambios, comparación o restauración de textos anteriores.
- Pantallas de Técnicas, Diagnóstico y Variantes (siguen ocultas).
- Pruebas del prompt con un modelo (SPEC-EVAL-001).
- Copiar contenido de los cursos: solo se aplican sus ideas, con palabras propias.

## Reglas

### Texto único

- Editar cambia el texto vigente. Se guarda al dejar de escribir y al salir (cambiar de módulo, abrir otro prompt o cerrar). Guardar también mientras se escribe evita perder el trabajo si el navegador se cierra; el resultado es el mismo: solo queda el último texto.
- `Terminar` y `Ajuste libre` reemplazan el texto sin pedir confirmación, y aparece `Deshacer` *(propuesta)*. `Deshacer` recupera el texto anterior al último cambio de la IA y desaparece al salir.
- Mientras la IA escribe, el texto no se puede editar.
- Un texto vacío no se guarda: se conserva el último válido y se avisa.
- Si otra pestaña guardó antes, no se sobrescribe en silencio: se ofrece cargar lo guardado o conservar lo propio.
- El prompt que la persona pegó al principio se conserva internamente para que la IA no pierda sus datos; no se muestra como versión.
- Tras `Terminar`, cambiar la respuesta de una sección aplica solo ese cambio sobre el texto vigente y respeta lo editado a mano *(propuesta)*. `Volver a analizar` lee de nuevo el texto vigente.
- Copiar y descargar usan lo que se ve en la hoja. El archivo se llama como el título, sin número de versión.

### Versiones ya guardadas

- Hoy hay 13 prompts con 24 versiones: 11 son anteriores a la última.
- Cada prompt abre con su última versión. Las 11 anteriores dejan de mostrarse, pero **no se borran** de la base de datos *(propuesta)*. Borrarlas es irreversible y requiere una orden aparte de Andrés. Solo desaparecen junto con su prompt, cuando este sale del límite de 10.

### Límite de 10 prompts

- Se conservan los 10 prompts con actividad más reciente (crear, editar o analizar). Al crear uno nuevo se borra el que lleva más tiempo sin usarse, con todos sus datos.
- El borrado ocurre solo al crear, en la misma operación: si crear falla, no se borra nada. Abrir la aplicación o leer un prompt nunca borra.
- Es definitivo. La entrada lo avisa junto al historial.
- La base de Andrés tiene 13 prompts: el historial muestra 10 y los otros 3 se borran al crear el siguiente. Antes de instalar el cambio se hace una copia de seguridad y se le dice cuáles son.

### Título

- El análisis devuelve un título de 2 a 6 palabras, máximo 60 caracteres, en el idioma del prompt, que dice para qué sirve («Correo para pedir un día libre»). No empieza por «Prompt para» ni copia el inicio del texto.
- Hasta tener análisis, o si el título no es válido, se usa el inicio del texto sin encabezados Markdown ni fórmulas como «necesito que por favor».
- Los prompts existentes reciben su título una vez, en una sola llamada a la IA durante la instalación del cambio *(propuesta; gasta uso de la cuenta de Andrés)*.

### Técnicas en el análisis

- Cada sección sin definir trae de 3 a 5 opciones concretas, distintas entre sí y adaptadas al prompt; solo puede haber menos si no hay opciones razonables. La respuesta propia siempre está disponible.
- Rol: sirve para fijar perspectiva, tono y enfoque, no para ganar exactitud. Si no aporta, «Sin rol» es una opción. Nunca se inventan credenciales ni años de experiencia.
- Contexto: pregunta para quién es, con qué fin y qué datos hay.
- Formato: propone la forma según el uso del resultado (tabla para comparar, pasos para ejecutar, JSON para otro programa).
- Ejemplos: se ofrecen cuando el formato es fijo o las categorías son propias; las opciones dicen qué tipo de ejemplo conviene.
- Tono: las opciones se pueden combinar.
- Preguntas neutras: no dan por buena una respuesta. Para decidir, se piden ventajas y desventajas.

### Técnicas en la reescritura

| Si la tarea es… | La reescritura usa… |
|---|---|
| Explicar o enseñar | nivel de quien aprende, un tema concreto, de lo fácil a lo difícil y comprobar que se entendió |
| Evaluar o revisar | criterios explícitos para juzgar; el rol crítico no los reemplaza |
| Reescribir un texto | qué operación hacer (corregir, resumir, cambiar el tono), para quién y qué se conserva |
| Analizar datos | tipo de análisis (comparar, tendencia, ranking, anomalías) y qué significa «mejor» |
| Generar ideas | cantidad exacta, criterios, restricciones y la misma forma para cada idea |
| Formato fijo o clasificación con categorías propias | los ejemplos que dio la persona, separados de las instrucciones y con el mismo formato |
| Cálculo, lógica o diagnóstico | pasos ordenados y verificación del resultado |
| Planear o decidir entre alternativas | comparar opciones con criterios y elegir una |
| Varios entregables | etapas con un resultado intermedio cada una |
| Código | lenguaje y versión, entradas y salidas, restricciones y pruebas |
| Buscar o usar herramientas | qué consultar, comprobar cada resultado antes de seguir, cuándo parar y cómo citar; solo si el destino tiene herramientas |

Además:

- El prompt no admite dos lecturas: alguien que lo siga al pie de la letra obtiene lo que la persona quiere.
- Instrucciones en positivo; las negativas quedan para límites comprobables.
- Si falta un dato, el prompt pide preguntarlo o decirlo, no inventarlo.
- La verificación crece con el riesgo: en salud, leyes, dinero o código de producción pide fuentes oficiales y marcar lo incierto.
- El material pegado va separado de las instrucciones. Los datos que cambian en cada uso se marcan como `{variable}`; los imprescindibles que faltan, como `[DATO: …]`.
- El prompt termina con criterios de calidad que se puedan comprobar.
- Solo se incluyen las restricciones que afectan al resultado: un prompt más largo no es mejor.
- «Qué cambió» nombra la técnica usada y por qué, en una o dos frases.
- Nunca se pide mostrar razonamiento privado (regla vigente de SPEC-AI-001).
- Siguen vigentes: conservar idioma, objetivo y hechos, y no añadir las secciones omitidas.

## Errores y límites

- Si falla la IA, el texto vigente no cambia y se puede reintentar.
- Si falla el guardado, el texto sigue en pantalla, se avisa y se reintenta al siguiente cambio o con un botón.
- Límite del texto: 60.000 caracteres (vigente).

## Persistencia y privacidad

- Migración sin borrado: se añade al análisis qué estado del texto leyó.
- El texto para `Deshacer` vive solo en memoria.
- Nada se envía a la IA sin una acción explícita; el guardado automático es local.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-PROMPT-601 | un prompt abierto | se edita y se deja de escribir | se guarda sin pulsar nada y se indica «Guardado» |
| NEXO-PROMPT-602 | un prompt editado | se sale y se vuelve a abrir | aparece exactamente el último texto y ningún otro |
| NEXO-PROMPT-603 | un cambio de la IA aplicado | se pulsa `Deshacer` | vuelve el texto anterior, incluida la edición a mano, y queda guardado |
| NEXO-PROMPT-604 | la IA o el guardado fallan | ocurre el error | el texto en pantalla no se pierde, lo guardado no cambia y se puede reintentar |
| NEXO-PROMPT-605 | el mismo prompt abierto en dos pestañas | la segunda guarda sobre un estado viejo | no sobrescribe: ofrece cargar lo guardado o conservar lo propio |
| NEXO-PROMPT-606 | un prompt con versiones anteriores a este cambio | se abre | muestra su última versión; las anteriores no aparecen y siguen en la base de datos |
| NEXO-PROMPT-607 | un prompt ya terminado y editado a mano | se cambia la respuesta de una sección | solo cambia lo relativo a esa sección y se conserva la edición |
| NEXO-PROMPT-608 | un prompt nuevo | termina el análisis | recibe un título de 2 a 6 palabras que no es el comienzo del texto |
| NEXO-PROMPT-609 | un título ausente o inválido | se guarda | se usa el comienzo limpio del texto y el análisis sigue siendo válido |
| NEXO-PROMPT-610 | una sección sin definir | termina el análisis | ofrece de 3 a 5 opciones distintas o, si son menos, solo las razonables, más la respuesta propia |
| NEXO-PROMPT-611 | un prompt de cada tipo de la tabla | se escribe el prompt | aplica la técnica de su fila y «Qué cambió» la nombra |
| NEXO-PROMPT-612 | un prompt sin rol o con datos faltantes | se escribe el prompt | no aparecen credenciales ni datos inventados; lo que falta queda en `[DATO: …]` |
| NEXO-PROMPT-613 | se copian o descargan textos | se usa la hoja | sale exactamente lo visible, con el aviso de `[DATO: …]` vigente |
| NEXO-PROMPT-614 | 10 prompts guardados | se crea otro | quedan los 10 con actividad más reciente y no queda ningún dato del borrado; si crear falla, siguen los 10 |
| NEXO-PROMPT-615 | muchos guardados y creaciones a la vez | terminan | cada texto queda completo, solo gana un guardado por estado, el resto recibe el aviso de conflicto y nunca hay más de 10 prompts |

NEXO-PROMPT-611 y 612 dependen del modelo: las instrucciones se comprueban con pruebas automáticas y el resultado, con una muestra real revisada a mano.

## Contradicciones con lo aprobado

| Vigente | Cambia a |
|---|---|
| NEXO-FOUNDATION-004 y NEXO-PROMPT-205: cada cambio crea una versión y conserva la anterior | Se reemplaza el texto vigente (601 a 603) |
| NEXO-PROMPT-204 y 206: historial de versiones visible | 602 y 606 |
| NEXO-PROMPT-307, 308 y 507: guardar o confirmar crea una versión | 603 |
| NEXO-PROMPT-313: un análisis desactualizado bloquea la generación | 607 |
| NEXO-PROMPT-402, 403 y 405: nombre con número, copiar lo guardado y editar crea versión | 613 |
| SPEC-EVAL-001 (propuesta): comparar versiones | Queda sin base; hay que replantearla antes de aprobarla |

## Origen de las técnicas

Ideas de los cursos de GameCode [Prompt Engineering](https://gamecode.me/cursos/prompt-engineering) y [Agentes de IA](https://gamecode.me/cursos/agentes-de-ia), cuyas 86 lecciones se revisaron el 2026-12-22 (de varias de agentes, la explicación completa y solo parte del ejemplo final), y las [buenas prácticas de prompting de Claude](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices).
