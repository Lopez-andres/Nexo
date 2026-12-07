# Flujo SDD de Nexo

**Estado:** vigente
**Última actualización:** 2026-11-27

## Propósito

Nexo usa *Spec-Driven Development* (SDD): se acuerda el comportamiento observable antes de construirlo. La especificación es el contrato principal; el código y las pruebas son su evidencia ejecutable.

## Roles

| Rol | Responsabilidad |
|---|---|
| Andrés | Decide producto, prioridad, alcance y cambios con impacto. |
| Claude | Lidera arquitectura y decisiones técnicas; aprueba especificación, plan y aceptación técnica. |
| Codex | Construye tareas aprobadas, ejecuta verificaciones y reporta evidencia. |

## Ciclo obligatorio

```text
Descubrir → Especificar → Planificar → Descomponer → Construir → Verificar → Aceptar → Actualizar contexto
```

1. **Descubrir:** separar hechos comprobados, supuestos, riesgos y preguntas. No convertir inferencias en requisitos.
2. **Especificar:** crear o actualizar una `SPEC` con alcance, exclusiones, estados, errores, privacidad y criterios observables `Dado / Cuando / Entonces`.
3. **Planificar:** Claude define enfoque técnico, archivos afectados, contratos, migraciones, riesgos y estrategia de pruebas. Si aparece una decisión de producto o arquitectura, se detiene y se registra para Andrés o un ADR.
4. **Descomponer:** se crean tareas pequeñas, cada una enlazada a uno o más criterios de aceptación.
5. **Construir:** Codex implementa solo las tareas aprobadas. Todo cambio de alcance vuelve a especificación y plan.
6. **Verificar:** Codex ejecuta las pruebas y comprobaciones definidas, revisa el diff y registra resultados exactos. Un criterio sin evidencia queda pendiente, no aprobado.
7. **Aceptar:** Claude revisa la trazabilidad, el diff y la evidencia técnica. Andrés acepta los cambios de producto o alcance.
8. **Actualizar contexto:** se actualizan `docs/`, `specs/`, ADR y Vault cuando el hecho sea confirmado. La memoria operativa nunca reemplaza estos artefactos.

## Artefactos mínimos por cambio

| Artefacto | Propósito | Ubicación |
|---|---|---|
| Especificación | Qué se debe observar y sus límites. | `specs/` |
| Plan técnico | Cómo se implementará y verificará. | tarea aprobada o `docs/tasks/` |
| ADR | Decisión técnica con alternativas y consecuencias. | `docs/architecture/` |
| Pruebas y evidencia | Demostrar criterios y registrar resultados. | `tests/`, auditoría o reporte de tarea |
| Contexto de proyecto | Estado, decisiones y pendientes confirmados. | `docs/` y Vault |

## Reglas de calidad

- No hay código sin especificación y plan aprobados.
- No hay aceptación sin evidencia reproducible.
- Las pruebas deben referenciar criterios de aceptación cuando sea viable.
- Cada cambio conserva la trazabilidad desde criterio hasta prueba o verificación.
- Los cambios de interfaz entre capas se definen como contrato antes de implementar ambos lados.
- Un agente puede proponer; solo Andrés decide producto y alcance.

## Prácticas complementarias propuestas

Estas prácticas se adoptan caso a caso; no son una obligación automática:

- pruebas de contrato para límites API, persistencia y proveedores;
- conjuntos de evaluación para calidad de análisis y reescritura de prompts;
- revisión independiente por un segundo agente antes de aceptar cambios sensibles;
- quality gates de CI para tipos, pruebas, build, análisis estático y dependencias;
- `CODEOWNERS` o reglas equivalentes para rutas sensibles.
