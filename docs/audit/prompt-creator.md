# Auditoría detallada: creador de prompts

**Estado:** auditoría estática completada; camino principal validado manualmente en Chrome
**Fuente:** `1792430699-5378.html`, versión activa del artefacto recuperado
**Fecha:** 2026-11-14

## Resultado ejecutivo

El módulo no es un simple formulario de reescritura. Es un asistente de recopilación progresiva con un estado local, versiones inmutables, análisis secundarios y exportación. La migración debe conservar esa secuencia; separar la lógica en componentes sin conservar el modelo de estados produciría una regresión funcional.

## Flujo reconstruido

1. El usuario introduce un prompt base.
2. `analyze()` valida que no esté vacío y llama a Claude con una salida JSON.
3. `applyAnalysis()` clasifica las siete secciones y crea preguntas para las faltantes.
4. `pendingKeys()` define el orden de recolección.
5. El usuario responde una sección, la omite o vuelve atrás.
6. `commitDraft()` convierte selecciones y texto personalizado en el contenido de la sección.
7. `finishCollect()` crea la primera versión estructurada y pasa a trabajo.
8. Técnicas, diagnóstico, variantes y ajustes generan nuevas versiones.
9. La vista puede copiarse, descargarse o rellenarse mediante variables y marcadores.

## Modelo de estado observado

### Estado de sesión

- `stage`: entrada o trabajo.
- `phase`: recopilación, lista o revisión.
- `tab`: secciones, técnicas, diagnóstico o variantes.
- `active`: sección que se está editando.
- `base`: prompt original.
- `sections`: estado, texto, pregunta, opciones y selección de cada sección.
- `versions`: lista de `{label, text, notes}`.
- `view`: versión visualizada.
- `tech`: técnicas seleccionadas y aplicadas.
- `meta`: nombre, objetivo, tipo, tokens, recomendaciones y hallazgos.
- `vals`: valores de variables para una copia de prueba.

### Estados de sección

- `missing`: sin resolver.
- `draft`: hay una selección en curso, todavía no confirmada.
- `filled`: resuelta y con texto.
- `skipped`: omitida explícitamente.

## Reglas funcionales comprobadas

- El análisis no marca como presente una sección solo por inferencia.
- Las opciones devueltas por Claude sustituyen las opciones genéricas cuando hay al menos dos.
- Una sección puede combinar varias opciones.
- Una sección marcada como `single` conserva solo la última selección.
- El texto personalizado se agrega a las opciones seleccionadas.
- Omitir no equivale a borrar el prompt base: la sección queda fuera de la reescritura.
- La navegación atrás conserva un borrador de selección.
- Una reescritura conserva la versión anterior.
- Copiar exige completar los marcadores `[DATO: ...]`, aunque permite forzar una segunda copia.
- Descargar permite marcadores sin completar, pero los conserva o rellena si hay valor.
- El historial evita duplicar el mismo prompt base y limita la lista a cinco entradas.
- Si Claude no está disponible, el módulo permite armar una salida local con las secciones.

## Contratos IA observados

### Análisis

Devuelve un objeto JSON con `secciones` y `prompt`. Cada sección contiene `presente`, `texto`, `pregunta` y `opciones`.

### Metadatos

Devuelve `nombre`, `objetivo`, `tipo`, `maxTokens`, `tecnicas` y `diagnostico`.

### Reescritura

Devuelve el prompt, una línea separadora `=====CAMBIOS=====` y entre dos y cuatro viñetas de cambios. El cliente separa ambas partes y conserva notas.

### Variantes

Devuelve un array de hasta cinco objetos con `enfoque` y `prompt`.

## Hallazgos que afectan la nueva especificación

1. El proveedor de IA está acoplado a `window.claude`; la aplicación independiente necesita una interfaz de proveedor.
2. La sesión de trabajo no se persiste completa: solo el historial de resultados y algunas preferencias sobreviven a una recarga.
3. El campo `maxTokens` es una estimación de salida, no un límite aplicado al resultado.
4. La casilla “pensar paso a paso” inserta una instrucción de razonamiento explícito. Debe revisarse y reemplazarse por criterios de verificación o una instrucción de síntesis breve.
5. El resultado puede contener hasta ocho marcadores `[DATO: ...]`, pero no existe todavía un modelo de datos formal para su edición y validación.
6. El diagnóstico y las técnicas se recalculan sobre la versión visible, no sobre un conjunto de pruebas.
7. El historial de cinco entradas no ofrece nombre de proyecto, etiquetas, búsqueda, importación ni recuperación remota.

## Validación funcional del camino principal

El artefacto se probó manualmente en Chrome con un prompt académico no sensible. El flujo de análisis, preguntas contextuales, selección de respuestas, omisión de tono y reescritura terminó correctamente. La salida creó una segunda versión y dejó un marcador para el texto fuente que no había sido proporcionado.

Hallazgos confirmados durante la prueba:

- La interfaz afirma que trabaja con seis secciones, aunque el estado real contiene siete, incluyendo `Ejemplos`.
- La salida final agrega una instrucción explícita de “Piensa paso a paso” bajo `Razonamiento`. Para Nexo, la nueva especificación debe reemplazarla por criterios de verificación y calidad observables.
- El comportamiento de marcadores es útil y debe conservarse como contrato formal, no como texto detectado por expresiones regulares únicamente.

## Validación aún pendiente

- Probar análisis válido, JSON inválido, rechazo, límite de tamaño y cancelación.
- Probar navegación atrás con borradores y secciones omitidas.
- Probar copia con cero, uno y varios marcadores.
- Probar descarga sin capacidad y con capacidad de descargas.
- Probar recarga del visor para comprobar qué estado se pierde.

La validación estática rápida quedó registrada en [prompt-creator-validation.md](prompt-creator-validation.md).
