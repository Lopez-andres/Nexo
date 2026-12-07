# Matriz de funcionalidades recuperadas

**Estado:** auditoría estática de la versión activa y comparación de etiquetas entre versiones
**Versión activa:** `1792430699-5378.html`
**Fecha:** 2026-11-14

## Lectura de estados

- **Comprobada:** aparece en la implementación inspeccionada.
- **Histórica:** aparece en una versión anterior, pero no en la activa.
- **No comprobada:** mencionada en documentación o propuesta, sin evidencia suficiente en el HTML activo.

## Matriz por módulo

| Módulo | Funcionalidad | Estado | Evidencia o nota |
|---|---|---|---|
| Prompts | Analizar prompt base | Comprobada | Llama a Claude y devuelve JSON estructurado. |
| Prompts | Secciones rol, tarea, audiencia, contexto, tono, formato y ejemplos | Comprobada | `SECS` contiene siete secciones. |
| Prompts | Preguntas para datos faltantes | Comprobada | Opciones, selección múltiple y texto personalizado. |
| Prompts | Reescritura progresiva | Comprobada | Cada aplicación genera una nueva versión. |
| Prompts | Técnicas recomendadas | Comprobada | Hasta cuatro recomendaciones del análisis. |
| Prompts | Diagnóstico | Comprobada | Hallazgos por nivel y sugerencia. |
| Prompts | Variantes | Comprobada | Genera hasta cinco variantes. |
| Prompts | Variables y marcadores | Comprobada | Variables `{nombre}` y huecos `[DATO: ...]`. |
| Prompts | Historial | Comprobada | Últimos cinco registros en `localStorage`. |
| Prompts | Parámetros sugeridos | Comprobada | Tipo, temperatura/top-p/top-k y tokens aproximados; son orientación, no ejecución. |
| Prompts | Evaluación con casos de prueba | No comprobada | No aparece un ejecutor de pruebas contra modelos reales. |
| Prompts | Límite de extensión en palabras | No comprobada | Hay `maxTokens`, pero no una barra de palabras. |
| Skills | Borrador `SKILL.md` | Comprobada | Frontmatter y cuerpo por secciones. |
| Skills | Validación de `name` y `description` | Comprobada | Incluye reglas de kebab-case y longitud. |
| Skills | Técnicas específicas | Comprobada | Ejemplos, checklist, validación, plantilla, scripts y activación. |
| Skills | Variantes de descripción | Comprobada | Genera hasta cinco descripciones. |
| Skills | Instalación automática | No comprobada | Solo se muestran instrucciones de destino. |
| Informes | Texto y adjuntos | Comprobada | Texto, PDF, Office, texto plano, HTML, RTF e imágenes. |
| Informes | Lectura local de documentos | Comprobada | PDF.js y JSZip se cargan desde CDN. |
| Informes | Transcripción de imágenes | Comprobada | Depende de capacidad de imágenes de Claude. |
| Informes | Preguntas editoriales | Comprobada | Tema, notas, orden, audiencia, contenido, estructura, estilo y paleta. |
| Informes | Generación HTML | Comprobada | Documento autocontenido con pestañas CSS. |
| Informes | Sanitización de vista previa | Comprobada | Elimina scripts, iframes, formularios y atributos peligrosos. |
| Informes | Paletas y contraste | Comprobada | Generación y cálculo local de contraste. |
| Informes | Historial | Comprobada | Últimos cinco informes en `localStorage`. |
| Informes | Presentación PowerPoint nativa | No comprobada | La salida activa es HTML. |
| Balance | Tablero financiero | Comprobada en artefacto | Debe excluirse por decisión de producto, no borrarse silenciosamente durante la auditoría. |
| Repaso | Tarjetas y quiz | Histórica | Aparece entre `1790822648-502a` y `1790960146-133a`; no aparece desde `1791149398-f20e`. |

## Funcionalidades transversales

- Tema claro/oscuro y persistencia del tema.
- Sonidos de interfaz con preferencia local.
- Descargas condicionadas a `window.claude.use('downloads')`.
- Modo manual cuando Claude no está disponible.
- Cancelación mediante `AbortController`.
- Copiado al portapapeles y fallback con `document.execCommand`.

## Riesgos funcionales detectados

1. El parámetro `maxTokens` puede confundirse con un límite de palabras.
2. La técnica de razonamiento paso a paso está codificada como opción; debe revisarse para no exigir exposición de razonamientos internos.
3. El historial local guarda resultados, pero no proyectos ni recuperación entre dispositivos.
4. El informe depende de librerías CDN y de capacidades específicas del visor.
5. La salida de informes tiene reglas editoriales muy específicas que deberían convertirse en requisitos y no quedar ocultas dentro de un prompt.
