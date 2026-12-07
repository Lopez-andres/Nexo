# Validación del creador de prompts

**Fecha:** 2026-11-14
**Artefacto:** `1792430699-5378.html`
**Tipo:** validación estática rápida + validación funcional manual en Chrome

## Comprobaciones realizadas

| Comprobación | Resultado | Evidencia |
|---|---|---|
| El JavaScript embebido puede analizarse | Pasa | `JS_PARSE_OK` con `new Function` sobre el bloque `<script>`. |
| Existe la configuración de siete secciones | Pasa | `SECS` está definido en el artefacto. |
| Existe el análisis de entrada | Pasa | `async function analyze()`. |
| Existe el flujo de reescritura | Pasa | `async function rewrite()`. |
| Existe confirmación de selecciones | Pasa | `function commitDraft()`. |
| Existe avance a recopilación terminada | Pasa | `function finishCollect()`. |
| Existe versionado | Pasa | `function pushVersion()`. |
| Existe historial local | Pasa | `HIST_KEY`, `histSave()` y `localStorage`. |
| Existe integración con Claude | Pasa | `window.claude.use(...)`. |
| El diff de la documentación no tiene errores de espacios | Pasa | `git diff --check`. |

## Prueba funcional manual en Chrome

**Entorno:** artefacto original abierto en Google Chrome, versión activa `1792430699-5378.html`.

| Paso | Resultado | Evidencia observada |
|---|---|---|
| Cargar el módulo Prompt | Pasa | Se muestran `Prompts`, `Skills`, `Informes`, `Balance`, estado `Listo`, entrada y acciones principales. |
| Analizar un prompt base | Pasa | El análisis terminó y clasificó las secciones presentes y faltantes. |
| Recopilar información faltante | Pasa | Las preguntas se generaron de forma contextual para rol, contexto, tono y formato. |
| Responder y avanzar | Pasa | Las selecciones quedaron reflejadas como secciones completadas. |
| Omitir una sección | Pasa | `Tono` quedó marcado como `omitida` y el flujo continuó. |
| Reescribir | Pasa | Se creó `v2: secciones completas` y la versión anterior permaneció disponible. |
| Manejar información desconocida | Pasa | El resultado creó un marcador `[DATO: ...]` para el texto del artículo, sin inventarlo. |

**Prompt de prueba:** `Resume las ideas principales de un texto académico para estudiantes universitarios.`

## Hallazgos funcionales confirmados

1. El texto introductorio indica “seis secciones”, pero el flujo real opera con siete: rol, tarea, audiencia, contexto, tono, formato y ejemplos.
2. La versión generada incluyó una instrucción de “Piensa paso a paso” dentro de `Razonamiento`. Esto contradice la dirección aprobada para Nexo: validar mediante criterios observables sin exigir ni exponer razonamiento interno. Debe tratarse como comportamiento heredado a corregir en la nueva implementación.
3. El marcador para el texto fuente demuestra que el artefacto evita completar datos que no recibió.

## Resultado

La estructura JavaScript del creador de prompts es sintácticamente válida y contiene los puntos principales del flujo identificado en la auditoría. No se detectó una ruptura estática en la documentación creada.

## No comprobado todavía

La prueba cubrió el camino principal, pero no cubre todavía:

- comprobar respuestas JSON válidas e inválidas;
- probar atrás, omitir y borradores;
- probar reescritura, diagnóstico y variantes;
- probar marcadores al copiar y descargar;
- comprobar qué persiste después de recargar.

## Próximo paso

Cerrar la arquitectura de la fundación robusta de Nexo y convertir `SPEC-PROMPT-001` en una especificación de implementación con contratos de dominio, persistencia y proveedor de IA.
