# SPEC-REPORT-001: Creador de informes

**Estado:** superseded (decisión de Andrés, 2026-12-10: Informes sale del producto)
**Prioridad:** media
**Versión:** 0.1

## Problema

El usuario tiene apuntes y documentos dispersos y necesita convertirlos en un informe web estructurado, legible y exportable.

## Objetivo

Extraer y organizar el contenido sin inventar información, guiar decisiones de estructura y estilo, y producir un informe HTML utilizable.

## Alcance comprobado del artefacto

- Entrada de texto y archivos.
- Clasificación de apuntes.
- Preguntas sobre tema, audiencia, contenido, estructura, estilo y paleta.
- Generación de HTML, vista previa, descarga e historial local.
- Pestañas por sección en versiones recientes.

## Fuera de alcance de esta versión

- Publicación automática del informe.
- Edición colaborativa.
- RAG persistente sobre una biblioteca de documentos.
- Presentaciones nativas PowerPoint.

## Criterios de aceptación preliminares

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-REPORT-001 | existe texto o un archivo legible | el usuario inicia el análisis | el sistema identifica temas y estructura sin presentar inferencias como hechos |
| NEXO-REPORT-002 | faltan decisiones editoriales | el análisis termina | el sistema muestra preguntas adaptadas sobre audiencia, estructura y estilo |
| NEXO-REPORT-003 | el usuario confirma las decisiones | solicita generar | se produce un HTML con las secciones acordadas |
| NEXO-REPORT-004 | el informe contiene enlaces o HTML peligroso | se prepara la vista previa | el sistema aplica sanitización y mantiene el contenido seguro |

## Preguntas abiertas

- ¿Qué formatos de archivo entran en el MVP?
- ¿La salida oficial será HTML, Markdown, PDF o varias?
- ¿Cómo se preservarán fuentes y citas?
- ¿Qué límite de tamaño y tratamiento de imágenes se necesita?
