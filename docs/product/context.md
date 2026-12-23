# Contexto del producto Nexo

**Estado:** Contexto de producto vigente; actualizado con la implementación de SPEC-PROMPT-005
**Fuente:** artefacto recuperado de Claude, versiones HTML locales, `artifact.json`, README y nota `wiki/herramientas/nexo.md` del Vault.
**Última revisión:** 2026-12-22

## Problema

Nexo reúne herramientas para convertir instrucciones iniciales en prompts, Agent Skills e informes utilizables. El artefacto original dependía de capacidades internas de Claude y se perdió parte de su continuidad; el proyecto debe reconstruirse sin asumir que todas las funciones recuperadas son definitivas.

## Objetivo inicial

Conservar y convertir en una aplicación independiente los flujos validados del artefacto, empezando por el creador de prompts.

## Módulos

### Incluidos en el alcance inicial

- Creador de prompts.
- Creador de Agent Skills.

### Estado de entrega

- Creador de prompts: proyecto/versiones persistentes, análisis estructurado, borrador guiado, copiar/descargar y mejora asistida implementados. SPEC-PROMPT-004 recibió aceptación técnica en la revisión de NEXT-001. SPEC-PROMPT-005 tiene revisión técnica y espera aceptación con proveedor real.
- Creador de Agent Skills: implementado según SPEC-SKILL-001, sin historial; probado con Claude Code local; pendiente aceptación.
- Interfaz de estudio en una sola pantalla (SPEC-UI-001): implementada y verificada; pendiente aceptación visual.
- Técnicas, diagnóstico, variantes y ajuste libre: construidos según SPEC-PROMPT-005; en pantalla solo queda «Ajuste libre». El análisis y la reescritura se han probado con el proveedor local Claude Code (ADR-007).
- Evaluación y comparación de versiones: etapa futura descrita como propuesta en SPEC-EVAL-001.
- Conexiones de proveedores por usuario: sin decisión; ADR-006 es un borrador de alternativas.

### Decisiones de alcance

- Creador de informes: excluido por decisión de Andrés (2026-12-10).
- Balance financiero: excluido por decisión de Andrés, aunque aparece en la versión HTML activa.
- Repaso activo: existió en versiones anteriores; su recuperación queda pendiente de decisión.

- La aplicación todavía no tiene autenticación ni autorización por propietario; usa un usuario local provisional y no debe exponerse públicamente.
- La integración Anthropic tiene pruebas HTTP simuladas y persistencia verificada; falta aceptación con proveedor real y revisión visual completa.
- La mejora de prompts usa el puerto existente, mantiene diagnósticos y propuestas fuera de la base de datos y crea una única versión guiada al confirmar.

## Principios de producto

- Un prompt mejor no tiene que ser más largo.
- Las preguntas deben completar información útil, no aumentar el formulario sin necesidad.
- El sistema debe distinguir datos comprobados de inferencias.
- La salida debe poder copiarse, descargarse y reutilizarse.
- La persistencia no debe depender únicamente del almacenamiento local del navegador.

## Estado de certeza

| Etiqueta | Uso |
|---|---|
| Comprobado | Visible en el artefacto o en una fuente local identificada. |
| Propuesta | Recomendación de arquitectura o producto aún no aprobada. |
| Por verificar | Información procedente de memoria, una versión antigua o una fuente en conflicto. |

## Fuentes y límites

- La nota de Obsidian describe Nexo como artefacto y marca parte de su contenido como “por verificar”.
- El artefacto recuperado es un monolito HTML con CSS y JavaScript embebidos.
- Este documento no fija todavía React, Vite, NestJS, Supabase ni un proveedor de IA.

## Documentos de trabajo

- [Lógica de negocio reconstruida](business-logic.md)
- [Matriz de funcionalidades recuperadas](../audit/feature-matrix.md)
- [Auditoría de cobertura del repositorio de diciembre de 2026](../audit/repo-audit-2026-12.md)
