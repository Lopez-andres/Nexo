# Metodología SDD de especificaciones

Nexo usa SDD (*Spec-Driven Development*). La especificación es el contrato vivo del cambio: define el resultado observable antes de planificar e implementar. El flujo operativo detallado está en [sdd.md](sdd.md).

## Regla principal

Codex no implementa una idea directamente. Implementa una especificación y un plan técnico aprobados, pequeños y verificables.

## Ciclo

1. **Descubrimiento:** separar hechos, hipótesis, propuestas y preguntas abiertas.
2. **Especificación:** describir comportamiento, estados, errores, persistencia y criterios de aceptación.
3. **Decisión:** registrar alternativas, trade-offs y consecuencias en un ADR cuando haya impacto técnico.
4. **Planificación:** Claude define el enfoque técnico, archivos afectados, riesgos, pruebas y tareas trazables.
5. **Construcción:** Codex implementa solo las tareas aprobadas.
6. **Verificación:** pruebas, comprobaciones estáticas, revisión del diff y evidencia de los criterios.
7. **Aceptación:** Claude valida técnicamente la evidencia; Andrés valida producto, alcance y cambios con impacto.

## Formato mínimo de una especificación

- ID y nombre.
- Estado: propuesta, aprobada, implementada o superseded.
- Problema y objetivo.
- Alcance.
- Fuera de alcance.
- Actores y flujo principal.
- Estados y transiciones.
- Reglas de negocio.
- Casos de error y límites.
- Persistencia y privacidad.
- Criterios de aceptación verificables.
- Riesgos, dependencias y preguntas abiertas.

## Criterios de aceptación

Cada criterio debe poder comprobarse con una acción y un resultado observable. Evitar frases como “funciona bien” o “es intuitivo”.

Formato recomendado:

```text
Dado [estado inicial], cuando [acción], entonces [resultado observable].
```

## Trazabilidad

Los requisitos usarán IDs estables (`NEXO-PROMPT-001`, `NEXO-SKILL-001`, etc.). Las decisiones deben indicar qué requisitos afectan y las pruebas deben referenciar los criterios que verifican.

## Fuentes de autoridad

1. Decisión explícita de Andrés.
2. Especificación aprobada del módulo.
3. Comportamiento comprobado del artefacto.
4. Propuesta de Codex o Claude, marcada como propuesta.
5. Memoria o inferencia, marcada como por verificar.
