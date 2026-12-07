# SPEC-PROMPT-001: Creador de prompts

**Estado:** propuesta, con dirección de producto aprobada
**Prioridad:** alta
**Versión:** 0.1

## Problema

El usuario parte de una instrucción incompleta y necesita convertirla en un prompt claro, reutilizable y evaluable sin añadir contenido inventado.

## Objetivo

Guiar el análisis, completar solo la información útil y producir una versión estructurada del prompt.

## Alcance comprobado del artefacto

- Secciones: rol, tarea, audiencia, contexto, tono, formato y ejemplos.
- Preguntas dinámicas con opciones.
- Técnicas, diagnóstico, variantes, variables y versiones.
- Historial local limitado.

La auditoría detallada está en [prompt-creator.md](../../docs/audit/prompt-creator.md).

## Alcance de la primera construcción

- Cualquier capacidad no descrita en esta especificación o en una especificación enlazada.

La primera construcción no debe crear una solución desechable. Debe integrarse con la fundación robusta de Nexo: cuentas, proyectos persistentes, base de datos y adaptadores de proveedores. La evaluación automática, RAG, tool calling y workflows agentic son capacidades posteriores, no razones para omitir contratos de dominio extensibles.

## Reglas iniciales

- No marcar como presente una sección que solo pueda inferirse.
- No inventar datos del usuario.
- Mantener el idioma del prompt base.
- Priorizar claridad y utilidad sobre longitud.
- Revisar las instrucciones antiguas de razonamiento antes de incorporarlas.

## Flujo funcional requerido para la primera construcción

1. Recibir una entrada no vacía.
2. Analizar la entrada con un proveedor de IA mediante un contrato estructurado.
3. Mostrar qué secciones están presentes y cuáles faltan.
4. Recopilar solo las secciones faltantes, con opciones y respuesta personalizada.
5. Permitir omitir una sección sin inventarla.
6. Generar un borrador estructurado.
7. Permitir refinamiento, técnicas, diagnóstico, variantes y ajustes libres.
8. Conservar el original y cada versión posterior.
9. Permitir copiar y exportar con reglas claras para marcadores pendientes.

## Estados mínimos

| Estado | Significado |
|---|---|
| Entrada | El usuario aún no ha analizado el prompt. |
| Analizando | El proveedor está procesando la entrada. |
| Recopilando | Hay secciones faltantes por resolver. |
| Listo | Hay un borrador que puede editarse. |
| Procesando | Se está creando una versión nueva. |
| Error recuperable | La operación falló y el trabajo local sigue disponible. |

## Contrato conceptual del dominio

```text
PromptProject
  id
  ownerId
  projectId
  baseText
  sections[]
  versions[]
  activeVersionId
  appliedTechniques[]
  variables[]
  createdAt / updatedAt
```

El proyecto versionado es la unidad principal de trabajo. Este contrato es conceptual; no autoriza todavía una tecnología o esquema de base de datos.

## Criterios de aceptación preliminares

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-PROMPT-001 | existe un prompt base no vacío | el usuario solicita analizarlo | el sistema identifica el estado de cada sección y no inventa datos presentados como hechos |
| NEXO-PROMPT-002 | falta información útil | el análisis termina | el sistema muestra una pregunta específica y opciones adaptadas al prompt |
| NEXO-PROMPT-003 | el usuario responde preguntas | confirma la recopilación | el sistema genera un prompt estructurado con las secciones resueltas |
| NEXO-PROMPT-004 | el usuario aplica una técnica | solicita reescritura | se crea una nueva versión y se conserva la anterior |
| NEXO-PROMPT-005 | una operación de IA falla | el proveedor devuelve un error | la interfaz conserva el trabajo local y muestra una recuperación accionable |
| NEXO-PROMPT-006 | hay una sección omitida | se genera la versión | la salida no añade esa sección ni inventa su contenido |
| NEXO-PROMPT-007 | existe un marcador sin valor | el usuario copia | el sistema avisa y permite completar o confirmar una copia explícitamente incompleta |
| NEXO-PROMPT-008 | el usuario modifica una versión | guarda el cambio | se crea una versión nueva y la anterior permanece recuperable |
| NEXO-PROMPT-009 | el análisis devuelve JSON inválido | termina la operación | el sistema no destruye la entrada y muestra una acción de reintento |
| NEXO-PROMPT-010 | faltan varias secciones | termina el análisis | las preguntas se presentan de forma contextual y en un orden determinista |
| NEXO-PROMPT-011 | el usuario omite una sección | se genera la versión | la sección queda registrada como omitida y no se rellena con contenido inventado |
| NEXO-PROMPT-012 | falta un dato necesario para ejecutar el prompt | se genera la versión | se crea un marcador explícito y editable para ese dato |
| NEXO-PROMPT-013 | se genera una versión verificable | termina la reescritura | la salida incluye criterios observables de calidad y no exige exponer razonamiento interno |

## Preguntas abiertas

- Las alternativas y recomendaciones están en [tablero de decisiones](../../docs/product/prompt-creator-decision-board.md).
- Secciones: las siete son definitivas (D-PR-007). Queda por definir cuáles son obligatorias u opcionales.
- ¿Cómo se definirá el límite de palabras frente a tokens?
- ¿Qué proveedor o proveedores se soportarán en el MVP?
- ¿Qué significa guardar un proyecto y qué datos se sincronizan?
- ¿Se conserva el historial de cinco elementos o se reemplaza por proyectos versionados?
- ¿La salida debe imponer una longitud por palabras, sugerirla o dejarla solo como instrucción?
- ¿Qué proveedor de IA será el primero y qué capacidades estructuradas garantiza?
- ¿Qué reemplaza a la instrucción de exponer razonamiento paso a paso?
