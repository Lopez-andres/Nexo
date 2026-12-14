# Contexto del producto Nexo

**Estado:** Borrador de trabajo
**Fuente:** artefacto recuperado de Claude, versiones HTML locales, `artifact.json`, README y nota `wiki/herramientas/nexo.md` del Vault.
**Última revisión:** 2026-11-14

## Problema

Nexo reúne herramientas para convertir instrucciones iniciales en prompts, Agent Skills e informes utilizables. El artefacto original dependía de capacidades internas de Claude y se perdió parte de su continuidad; el proyecto debe reconstruirse sin asumir que todas las funciones recuperadas son definitivas.

## Objetivo inicial

Conservar y convertir en una aplicación independiente los flujos validados del artefacto, empezando por el creador de prompts.

## Módulos

### Incluidos en el alcance inicial

- Creador de prompts.
- Creador de Agent Skills.

### Decisiones de alcance

- Creador de informes: excluido por decisión de Andrés (2026-12-10).
- Balance financiero: excluido por decisión de Andrés, aunque aparece en la versión HTML activa.
- Repaso activo: existió en versiones anteriores; su recuperación queda pendiente de decisión.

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
