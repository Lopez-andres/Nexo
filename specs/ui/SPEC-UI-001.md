# SPEC-UI-001: Estudio en una sola pantalla, como el artefacto

**Estado:** implementada y verificada técnicamente (2026-12-22); pendiente aceptación visual de Andrés
**Prioridad:** alta
**Versión:** 0.2
**Última actualización:** 2026-12-22

La versión 0.2 reúne en el cuerpo de la spec los ajustes que Andrés pidió tras probar la 0.1: entrada a lo ancho, sin nombre de proyecto, sin pestañas, menos clics, reescritura con IA al terminar y memoria entre módulos.

## Problema

La interfaz anterior apilaba tarjetas en una página larga. Para sacar un prompt había que desplazarse y pulsar más que en el artefacto original. El flujo debe seguirse en una misma pantalla, sin desplazar la página, y terminar con un prompt robusto listo para copiar.

## Objetivo

Reproducir la estructura del artefacto sobre las funciones ya construidas: entrada, franja de secciones, preguntas a la izquierda y resultado a la derecha, todo dentro de la ventana.

## Alcance

- Barra superior: marca, módulos `Prompts · Skills`, estado de la aplicación y tema claro/oscuro.
- Paleta, tipografías (Quicksand, Manrope, IBM Plex Mono) y acento por módulo: verde en Prompts y azul en Skills.
- Prompts: entrada con el prompt base y proyectos recientes; estudio con franja de siete secciones, panel de preguntas con pie fijo y hoja del resultado con versiones, copiar, descargar, edición manual y ajuste libre.
- Skills: el mismo patrón, con seis secciones más «Nombre y descripción», `SKILL.md`, validación, destino, rutas de instalación y descarga.

## Fuera de alcance

- Pestañas y botones de Técnicas, Diagnóstico y Variantes (decisión de Andrés, 2026-12-22). El backend de SPEC-PROMPT-005 se conserva; en pantalla queda «Ajuste libre».
- Informes, Balance y Repaso; sonidos del artefacto *(propuesta)*.
- Plantillas de inicio, pruebas del prompt, convertir en skill, mis proyectos completos, cuentas, diferencias entre versiones y "de dónde salió" (necesitan spec propia).
- Ajuste fino de móvil: solo se apila en una columna.

## Flujo principal

1. `/` abre Prompts.
2. Entrada: la persona pega el prompt base y pulsa `Analizar prompt`. Se crea el proyecto, con el nombre tomado del inicio del prompt, y el análisis empieza sin otro clic.
3. Estudio: el panel pregunta solo las secciones que faltan o están poco claras, una a la vez, con opciones múltiples y respuesta propia, y `Atrás`, `Omitir` y `Siguiente` en un pie fijo.
4. `Terminar`: las secciones detectadas se confirman solas *(propuesta)*, Nexo arma el borrador, la IA lo reescribe como un prompt completo y se guarda como versión nueva.
5. La hoja muestra la versión activa con `Copiar`, `Descargar` y `Editar` en la cabecera, y qué cambió.
6. `Ajuste libre` deja una propuesta en la hoja y solo se guarda al confirmar.

## Reglas de negocio

- Siguen vigentes SPEC-PROMPT-002 a 005, SPEC-AI-001 y SPEC-SKILL-001, con una excepción: **el borrador guiado ya no exige vista previa antes de guardar** (SPEC-PROMPT-003). El historial conserva las versiones anteriores.
- Nada se envía a la IA sin acción explícita. `Analizar prompt`, `Terminar`, `Escribir el prompt`, confirmar la última sección y `Refinar con este ajuste` son esas acciones.
- La reescritura:
  - conserva el idioma, el objetivo y todos los hechos, enlaces y restricciones del autor;
  - no inventa datos: lo que falte queda marcado con `[DATO: …]`;
  - mueve a su sección lo que esté mal ubicado;
  - no añade las secciones que el autor omitió (NEXO-PROMPT-006 y 011).
- Si la reescritura falla, no se guarda nada, las decisiones se conservan y «Escribir el prompt» permite reintentar.
- Si la reescritura termina pero no se puede guardar (por ejemplo, otra pestaña guardó antes), el texto queda en la hoja como propuesta sin guardar.
- Con una edición a mano o una propuesta sin guardar en la hoja, Nexo no escribe el prompt: avisa y conserva ese trabajo hasta que la persona lo guarde o lo descarte.
- Volver a analizar reinicia el panel, no la hoja: se conservan la edición, la propuesta y el ajuste escrito.
- Cada `Terminar` cuesta una llamada al proveedor configurado.
- Copiar y descargar usan la versión activa guardada.

## Persistencia y privacidad

Igual que las specs de origen. Además:

- La preferencia de tema se guarda en `localStorage`; no contiene contenido del usuario.
- Lo que está abierto (texto de la entrada, paso, opciones marcadas, propuesta sin confirmar y borrador de la skill) vive en memoria mientras la pestaña esté abierta, nunca en el disco. Recargar lo pierde; Skills avisa antes de salir.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-UI-001 | cualquier pantalla | se observa la barra superior | muestra Nexo, `Prompts · Skills`, el estado actual y el cambio de tema, que se recuerda al recargar |
| NEXO-UI-002 | la entrada de Prompts | la persona pega un prompt y pulsa `Analizar prompt` | se crea el proyecto sin pedir nombre, abre su estudio y el análisis empieza sin otro clic |
| NEXO-UI-003 *(reemplazado por NEXO-UI-017)* | hay proyectos guardados | se abre la entrada | aparecen los cinco más recientes con su número de versiones y se puede abrir cada uno |
| NEXO-UI-004 | un estudio en escritorio (≥ 980 px) | se recorre el flujo | la página no se desplaza: el panel y la hoja se desplazan por dentro y el pie del paso queda visible |
| NEXO-UI-005 | un análisis con secciones pendientes | se recorre el panel | se ven `Sección i de N por definir · K listas`, la pregunta, las opciones como casillas y la respuesta propia, con `Atrás`, `Omitir` y `Siguiente` |
| NEXO-UI-006 | la franja de secciones | se pulsa una sección | el panel la muestra para editarla u omitirla; el estado de cada píldora se distingue por texto o icono, no solo por color |
| NEXO-UI-007 *(reemplazado por SPEC-PROMPT-006)* | se termina la recolección | se pulsa `Terminar` | se guarda una sola versión nueva con el prompt reescrito y queda visible en la hoja con qué cambió |
| NEXO-UI-008 *(reemplazado por NEXO-PROMPT-603)* | una propuesta de Ajuste libre | aparece | se ve en la hoja con "Qué cambió" y solo se guarda al confirmar |
| NEXO-UI-009 *(reemplazado por NEXO-UI-020 y SPEC-PROMPT-006)* | la hoja | se elige otra versión, se copia, se descarga o se edita a mano | se ve esa versión; copiar y descargar usan la activa con el aviso de `[DATO: …]`; la edición manual crea una versión nueva |
| NEXO-UI-010 | una operación de IA en curso o fallida | ocurre | el estado de la barra lo dice y un error es recuperable sin perder lo escrito |
| NEXO-UI-011 | Skills | se recorre de la idea a la descarga | sigue el mismo patrón, sin pestañas, y cumple NEXO-SKILL-001 a 011 |
| NEXO-UI-012 | tema claro y oscuro | se revisa el contraste | texto y controles cumplen WCAG AA y el foco es visible |
| NEXO-UI-013 | una sección omitida | se reescribe el borrador | el prompt guardado no contiene esa sección |
| NEXO-UI-014 | la reescritura falla | se pulsa `Terminar` | no se crea ninguna versión y `Escribir el prompt` permite reintentar |
| NEXO-UI-015 | el prompt guardado supera 12.000 caracteres | termina la reescritura | aparece un aviso no bloqueante (sustituye el momento de NEXO-PROMPT-318) |
| NEXO-UI-016 | hay trabajo abierto en un módulo | se va al otro y se vuelve | se recupera la pantalla, el paso, las opciones y el texto |

## Dependencias

SPEC-PROMPT-002 a 005, SPEC-AI-001, SPEC-SKILL-001 y `docs/design/principios-ui.md`.

## Decisiones *(propuesta)* pendientes de auditoría de Andrés

1. Confirmar solas las secciones detectadas al terminar.
2. Dejar fuera los sonidos del artefacto.

## Notas de implementación

Plan y tareas en `docs/tasks/UI-002-brief.md`; evidencia en `docs/audit/single-screen-studio-validation.md`.
