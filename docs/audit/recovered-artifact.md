# Auditoría inicial del artefacto recuperado

**Estado:** Borrador basado en inspección estática
**Fuente principal:** `/Users/andy/Downloads/artifacts/0d7dd6f5-4cea-4dd8-83da-4f187d1ebc32/`

## Inventario

- `artifact.json` registra 19 versiones HTML entre el 25 de septiembre y el 19 de octubre de 2026.
- La versión activa es `1792430699-5378.html`.
- El repositorio personal de Nexo tenía solo `README.md` y `LICENSE` al iniciar esta fase.

## Funcionalidades comprobadas en la versión activa

### Creador de prompts

- Analiza un prompt base en siete secciones: rol, tarea, audiencia, contexto, tono, formato y ejemplos.
- Pregunta por las secciones faltantes mediante opciones.
- Genera una versión estructurada en Markdown.
- Recomienda técnicas y permite aplicarlas.
- Produce diagnóstico y variantes.
- Mantiene versiones durante la edición.
- Incluye variables reutilizables.
- Guarda los últimos cinco prompts en `localStorage`.

### Creador de skills

- Genera un `SKILL.md` con frontmatter y secciones guiadas.
- Valida nombre, descripción y estructura.
- Incluye técnicas específicas para skills y variantes de descripción.
- Explica destinos para Claude Code, Claude.ai y otras herramientas compatibles.

### Creador de informes

- Analiza apuntes y archivos adjuntos.
- Clasifica contenido, guía decisiones y genera HTML.
- Permite paletas, revisión, vista previa, descarga e historial local.

## Dependencias del entorno de Claude

- Usa `window.claude.use('sample')` para las capacidades de IA.
- Usa `window.claude.use('downloads')` para entregar archivos.
- El procesamiento de imágenes se describe como transcripción mediante Claude.
- El artefacto no contiene un backend independiente ni una API de proveedor desacoplada.

## Riesgos de migración

- La lógica de presentación, estado, prompts y persistencia está mezclada en un único HTML.
- `localStorage` no es una estrategia suficiente para recuperar proyectos entre dispositivos.
- Los prompts internos contienen reglas antiguas que deben revisarse antes de convertirlas en contratos del producto.
- La versión activa todavía incluye Balance, que contradice el alcance actual.
- La auditoría fue estática; aún no constituye validación visual o funcional en navegador.

## Diferencias históricas relevantes

- Las primeras versiones tenían Prompts, Skills e Informes.
- Repaso activo apareció después y dejó de aparecer en la versión activa.
- Balance apareció posteriormente y sigue presente en la versión activa.
- Las versiones recientes añadieron historial de informes, descarga con nombres únicos y revisión de paletas.

## Pendientes de auditoría

- Ejecutar cada flujo en el artefacto y registrar estados, errores y límites.
- Comparar diferencias funcionales entre versiones, no solo etiquetas visibles.
- Confirmar qué comportamiento de Repaso se quiere recuperar o descartar.
- Revisar los prompts internos para retirar instrucciones que exijan revelar razonamientos internos.

La matriz detallada está en [feature-matrix.md](feature-matrix.md) y la lógica de negocio reconstruida está en [business-logic.md](../product/business-logic.md).
