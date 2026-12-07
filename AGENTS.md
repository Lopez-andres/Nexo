# Instrucciones para agentes de Nexo

## Roles

- Claude actúa como líder técnico y arquitecto: aclara el problema, dirige las decisiones técnicas, aprueba la especificación, el plan y la aceptación técnica.
- Codex actúa como constructor: implementa exclusivamente el alcance aprobado, ejecuta las verificaciones y reporta evidencia.
- Andrés decide producto, alcance y cambios con impacto.

Los documentos históricos que nombren a Codex como líder o a Claude Code como constructor describen trabajos anteriores; estos roles vigentes prevalecen.

## Reglas de trabajo

- Lee `CLAUDE.md`, `docs/product/`, `docs/architecture/` y la especificación de la tarea antes de editar.
- Trabaja con SDD (*Spec-Driven Development*): especificación aprobada → plan técnico → tareas verificables → implementación → evidencia de aceptación.
- No implementes una funcionalidad sin una especificación aprobada, un plan técnico aprobado y criterios de aceptación verificables.
- No inventes comportamiento del artefacto: distingue `Comprobado`, `Propuesta` y `Por verificar`.
- No elimines una funcionalidad existente sin una decisión documentada.
- Mantén los cambios pequeños y revisables.
- Ejecuta las verificaciones indicadas por la especificación y reporta los resultados exactos.
- No incluyas secretos, credenciales ni datos del Vault en el repositorio.

## Flujo obligatorio

1. Lee la especificación y el contexto relevante.
2. Define o revisa el plan técnico y las tareas trazables a los criterios de aceptación.
3. Resume el plan y los archivos que cambiarás; espera aprobación cuando el plan introduzca una decisión técnica o de alcance nueva.
4. Implementa solo las tareas aprobadas.
5. Ejecuta pruebas y comprobaciones estáticas.
6. Revisa el diff por seguridad, corrección, rendimiento y mantenibilidad.
7. Entrega un reporte con cambios, pruebas, riesgos, pendientes y trazabilidad a la especificación.

## Documentación

- `docs/` contiene decisiones, contexto, auditorías y metodología.
- `specs/` contiene el contrato funcional de cada módulo.
- `docs/workflow/sdd.md` define el ciclo operativo SDD de Nexo.
- `memory/` contiene memoria operativa del proyecto; no es una fuente de verdad para requisitos.
- Las decisiones aprobadas prevalecen sobre propuestas anteriores, pero no se borran: se marcan como superseded.
