# Contexto del producto Nexo

**Estado:** Contexto de producto vigente; actualizado con la implementación de SPEC-PROMPT-005
**Fuente:** artefacto recuperado de Claude, versiones HTML locales, `artifact.json`, README y nota `wiki/herramientas/nexo.md` del Vault.
**Última revisión:** 2026-12-23

## Problema

Nexo reúne herramientas para convertir instrucciones iniciales en prompts, Agent Skills e informes utilizables. El artefacto original dependía de capacidades internas de Claude y se perdió parte de su continuidad; el proyecto debe reconstruirse sin asumir que todas las funciones recuperadas son definitivas.

## Objetivo inicial

Conservar y convertir en una aplicación independiente los flujos validados del artefacto, empezando por el creador de prompts.

## Módulos

### Incluidos en el alcance inicial

- Creador de prompts.
- Creador de Agent Skills.

### Estado de entrega

- Creador de prompts (SPEC-PROMPT-006 y 007): análisis con opciones, escritura con IA y un solo texto por prompt que se guarda solo. Se conservan los últimos 10. Un control escribe en el prompt el límite de palabras de la respuesta. Implementado y probado con IA real; pendiente la aceptación.
- Creador de Agent Skills (SPEC-SKILL-001 y 002): opciones por sección y moldeado según la herramienta, sin historial. Implementado; pendiente lo mismo.
- Interfaz (SPEC-UI-001 y 002): estudio en una sola pantalla, sonidos, carga y deslizamiento. Implementada; pendiente aceptación visual.
- Proveedor: la API de Anthropic o, solo para uso personal, el Claude Code instalado en el equipo (ADR-007).
- Evaluación y comparación de versiones: propuesta en SPEC-EVAL-001; hay que replantearla porque ya no hay versiones.
- Conexiones de proveedores por usuario: sin decisión; ADR-006 es un borrador de alternativas.

### Decisiones de alcance

- Creador de informes: excluido por decisión de Andrés (2026-12-10).
- Balance financiero: excluido por decisión de Andrés, aunque aparece en la versión HTML activa.
- Repaso activo: existió en versiones anteriores; su recuperación queda pendiente de decisión.

- Inicio de sesión con Google y prompts separados por cuenta (SPEC-AUTH-001): construido y probado con Google simulado; falta una entrada real. El modo local sigue sin cuenta y no debe exponerse públicamente.
- Despliegue: AWS Amplify publica `main` en <https://nexo-1dbaxu.amplify.app> con cada cambio. Desde el 2026-12-24 producción está desplegada con su base de datos y acceso solo para correos autorizados; falta probar el inicio de sesión con Google y configurar la IA (aplazado por Andrés).
- Uso local: en el Mac de Andrés, `Nexo.app` arranca y apaga todo con un clic (LOCAL-APP-001), con PostgreSQL nativo en vez de Docker (LOCAL-APP-002).
- Mejoras de calidad aplazadas: [QUALITY-001](../tasks/QUALITY-001-mejoras-pendientes.md).
- La integración Anthropic tiene pruebas HTTP simuladas y persistencia verificada; el Claude Code local se probó con una muestra real y la API con clave todavía no. Falta la aceptación visual.
- La mejora de prompts se aplica al texto vigente y se puede deshacer; no guarda versiones (ADR-008).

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
