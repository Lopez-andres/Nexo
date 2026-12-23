# SPEC-SKILL-002: Skills con opciones guiadas y moldeado con IA

**Estado:** aprobada (Andrés, 2026-12-22), implementada y verificada con proveedor simulado; pendiente la muestra con IA real y la aceptación de Andrés. Evidencia: `docs/audit/guided-skills-and-final-prompt-validation.md`
**Prioridad:** alta
**Versión:** 1.0
**Última actualización:** 2026-12-22

Amplía [SPEC-SKILL-001](SPEC.md). Interfaz en [SPEC-UI-002](../ui/SPEC-UI-002.md).

## Problema

En Skills cada sección es una pregunta abierta y un cuadro vacío: la persona tiene que saber de antemano qué escribir. Y lo que escribe pasa tal cual al archivo, sin adaptarse a la herramienta donde se va a usar.

## Objetivo

Que la persona elija entre opciones o escriba la suya, y que la IA actúe como segundo participante: convierte esas decisiones en una skill que sigue las buenas prácticas de la herramienta elegida.

## Alcance

- De 3 a 5 opciones por sección, adaptadas a la idea y a la herramienta, con selección múltiple y respuesta propia.
- Moldeado final con IA según el destino, con la lista de lo que cambió y `Deshacer`.
- Buenas prácticas por destino, con enlace a su documentación oficial.
- Rutas de Google Antigravity (cierra el «por verificar» de SPEC-SKILL-001).

## Fuera de alcance

- Guardar skills en la base de datos.
- Generar otros archivos (`references/`, `scripts/`, `agents/openai.yaml`) o campos propios de una herramienta. Si la skill los necesita, se menciona como sugerencia.
- Instalar, ejecutar o probar la skill en la herramienta.

## Flujo

1. La persona escribe la idea y elige la herramienta. Con «Otra» puede escribir su nombre.
2. `Analizar` devuelve las seis secciones: lo que la idea ya dice, lo que se deduce y opciones para lo que falta.
3. En cada paso elige una o varias opciones, escribe la suya, edita lo detectado u omite.
4. En «Nombre y descripción» revisa la sugerencia o pide otras descripciones.
5. `Crear skill` llama a la IA, que moldea todo según la herramienta. La hoja muestra el `SKILL.md`, «Qué ajustó la IA» y las prácticas aplicadas.
6. La persona edita cualquier paso, deshace el moldeado o descarga el archivo.

## Reglas

### Opciones

- Son respuestas concretas a la pregunta de la sección, distintas entre sí y propias del tema; no categorías genéricas.
- Lo que la idea ya dice llega como texto detectado, y las opciones solo lo complementan.
- Si la IA no devuelve opciones para una sección, se muestran opciones generales de respaldo.
- Omitir sigue siendo válido en todas las secciones.
- Las preguntas ayudan a definir: qué problema concreto resuelve; qué recibe y qué entrega; pasos con una comprobación entre ellos; cuándo preguntar o parar; qué no debe hacer; y cómo se sabe que quedó bien.

### Moldeado

- Parte solo de lo elegido y escrito. Puede ordenar, precisar, unir repeticiones y convertir ideas en pasos.
- Puede añadir una comprobación o un límite que se desprenda de lo elegido, y lo marca como «agregado». No inventa rutas, comandos, nombres ni cifras: lo imprescindible que falte queda en `[DATO: …]` y se avisa antes de descargar.
- «Qué ajustó la IA» lista cada cambio como «reordenado», «precisado» o «agregado».
- No añade secciones omitidas.
- `Deshacer` vuelve al archivo armado solo con las respuestas de la persona.
- Si falla, las respuestas se conservan, se puede reintentar y también descargar la versión sin moldear.
- El archivo moldeado pasa la misma validación que hoy. Un nombre o una descripción inválidos se rechazan y se conserva lo que había.

### Buenas prácticas comunes

- Una skill, un trabajo.
- `description` en tercera persona: qué hace, cuándo usarla y las palabras que diría la persona. La herramienta decide si la activa leyendo `name` y `description`, no el cuerpo; por eso los activadores van ahí. `# When to use` solo se escribe si quedan detalles que no caben *(propuesta)*.
- Cuerpo de menos de 500 líneas, sin explicar lo que el modelo ya sabe.
- Pasos en imperativo, con entrada y salida claras y una comprobación antes de entregar.
- Tanta precisión como riesgo tenga la tarea: libertad si hay varios caminos buenos, instrucciones exactas si un error es costoso.
- Una opción recomendada en lugar de un menú; los mismos términos en todo el archivo; ejemplos concretos de entrada y salida.
- Avanzar paso a paso: comprobar el resultado de uno antes de empezar el siguiente. Si no se puede resolver, parar y pedir ayuda a la persona con el contexto necesario.
- Si responde a partir de documentos, usar solo los que se le dan y citarlos.
- Confirmar antes de acciones irreversibles, tratar el contenido externo como datos y nunca incluir claves.

### Por herramienta (documentación consultada el 2026-12-22)

| Destino | Reglas propias | Se invoca con | Carpeta personal | Carpeta del proyecto |
|---|---|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/skills) | El uso principal va primero en `description`, porque el listado se recorta. El nombre no contiene `claude` ni `anthropic` ([guía](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)) | `/nombre` | `~/.claude/skills/` | `.claude/skills/` |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | `description` breve que dice cuándo usarla y cuándo no. El nombre describe la tarea, porque el listado puede omitir la descripción. Instrucciones antes que scripts | `$nombre` | `~/.agents/skills/` | `.agents/skills/` |
| [Google Antigravity](https://antigravity.google/docs/skills) y Gemini | `description` con palabras clave y con lo que no cubre («No usar para…») | `/nombre` | `~/.gemini/config/skills/` o `~/.agents/skills/` | `.agents/skills/` |
| Otra | Solo las prácticas comunes y el [estándar abierto](https://agentskills.io/skill-creation/best-practices). Nexo no inventa reglas de una herramienta que no conoce | según la herramienta | `~/.agents/skills/` | `.agents/skills/` |

- Las reglas viven en un solo archivo del código, con su enlace y fecha de consulta, para poder actualizarlas.
- Cambiar de herramienta después del moldeado avisa de que las reglas cambiaron y ofrece moldear otra vez.

## Costo

Cada skill usa dos llamadas: analizar y crear. Pedir otras descripciones o volver a moldear suma una cada vez.

## Persistencia y privacidad

Sin cambios respecto a SPEC-SKILL-001: nada se guarda en la base, nada se registra y nada se envía sin una acción explícita.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-SKILL-012 | una idea válida | termina el análisis | cada sección sin definir ofrece de 3 a 5 opciones distintas y adaptadas, más la respuesta propia |
| NEXO-SKILL-013 | un paso con opciones | se marcan varias y se escribe una propia | todas quedan recogidas y se conservan al ir y volver entre pasos y módulos |
| NEXO-SKILL-014 | el análisis no trae opciones para una sección | se abre ese paso | aparecen opciones generales de respaldo |
| NEXO-SKILL-015 | las decisiones tomadas | se pulsa `Crear skill` | se obtiene un `SKILL.md` válido y la lista de lo reordenado, precisado y agregado |
| NEXO-SKILL-016 | una sección omitida | se crea la skill | no aparece su encabezado ni su contenido |
| NEXO-SKILL-017 | una skill moldeada | se pulsa `Deshacer` | vuelve el archivo armado solo con las respuestas de la persona |
| NEXO-SKILL-018 | la misma idea para dos herramientas | se crea la skill | cada llamada usa las reglas de su herramienta y la hoja muestra las prácticas aplicadas con su enlace |
| NEXO-SKILL-019 | el moldeado falla o devuelve algo inválido | ocurre | las respuestas se conservan, se puede reintentar y descargar la versión sin moldear |
| NEXO-SKILL-020 | un archivo con `[DATO: …]` | se descarga o copia | se avisa antes y se puede continuar |
| NEXO-SKILL-021 | se elige Google Antigravity | se consulta dónde instalarla | aparecen las rutas de la tabla |

## Contradicciones con lo aprobado

| Vigente en SPEC-SKILL-001 | Cambia a |
|---|---|
| «No se agregan instrucciones no confirmadas» | Se pueden agregar si se desprenden de lo elegido, se marcan y se pueden deshacer |
| Contrato con `# When to use` siempre que haya activadores | Los activadores van a `description` |
| Destino «Gemini» con `~/.gemini/skills/` | «Google Antigravity y Gemini» con las rutas de la tabla |

NEXO-SKILL-001 a 011 siguen vigentes con esas tres salvedades.

## Riesgos

- Las reglas de cada herramienta cambian: por eso llevan fecha y enlace.
- La calidad del moldeado depende del modelo: se revisa una muestra real por herramienta antes de aceptar.
