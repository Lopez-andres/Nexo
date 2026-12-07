# ADR-001: Fundación de producto robusta y extensible

**Estado:** Aprobada como dirección de producto
**Fecha:** 2026-11-14
**Decisor:** Andrés

## Contexto

Nexo comenzó como un artefacto personal usado durante meses. La experiencia demostró valor real, especialmente en estructuración y refinamiento de prompts. El objetivo ahora es convertirlo en un producto de portafolio que pueda compartirse con otras personas, conectar diferentes proveedores de IA y crecer con nuevos módulos.

## Decisión

Nexo se diseñará como una aplicación robusta y extensible desde su base. Se entregará por fases para controlar el riesgo, pero las decisiones de dominio y arquitectura no deben reducirlo a un prototipo desechable.

La base debe contemplar:

- cuentas de usuario;
- proyectos persistentes y versionados;
- base de datos;
- proveedor de IA desacoplado mediante adaptadores;
- importación y exportación;
- evaluación futura de prompts;
- relación entre prompt refinado, evaluación y skill;
- módulos adicionales sin acoplarlos a un monolito de interfaz.

## Opciones consideradas

### Opción A: MVP desechable

Construir primero una interfaz rápida con almacenamiento local y dejar la robustez para una reescritura posterior.

**Se descarta** porque puede perder funcionalidades del artefacto y generar una segunda migración costosa.

### Opción B: producto por fases con fundación extensible

Construir verticalmente, empezando por Prompt Creator, pero con contratos de dominio, persistencia y proveedor que soporten crecimiento.

**Elegida** porque equilibra entrega incremental con la visión de producto.

### Opción C: plataforma completa desde el primer sprint

Implementar simultáneamente cuentas, varios proveedores, evaluación, skills, informes y colaboración.

**Se descarta como estrategia de entrega** porque dispersa el foco y eleva el riesgo, aunque algunas decisiones de base sí deben prepararse desde el inicio.

## Consecuencias

### Positivas

- Menor riesgo de perder el trabajo del usuario.
- Base adecuada para compartir Nexo públicamente.
- Cambio de proveedor de IA sin reescribir el dominio.
- Trazabilidad entre prompt, versiones, evaluaciones y skills.
- Mejor valor como proyecto de portafolio.

### Negativas

- Mayor trabajo inicial de modelado, seguridad y persistencia.
- Habrá que definir autenticación, privacidad, costos y límites de uso.
- No todas las capacidades se entregarán en la primera iteración.

## Requisitos afectados

- `SPEC-PROMPT-001` debe hablar de proyectos persistentes y no solo historial.
- La persistencia multi-dispositivo deja de ser una exclusión estructural.
- El contrato del proveedor de IA debe ser una decisión de arquitectura, no una llamada directa desde la interfaz.
- Evaluación y conversión a skill deben reflejarse como capacidades futuras trazables.
