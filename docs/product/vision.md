# Visión de producto: Nexo

**Estado:** dirección de producto confirmada por Andrés
**Fecha:** 2026-11-14

## Propósito

Nexo será una plataforma web robusta para diseñar, refinar, organizar y reutilizar instrucciones para sistemas de inteligencia artificial.

No se construye únicamente como un ejercicio académico ni como un MVP desechable. Debe convertirse en un producto de portafolio con calidad suficiente para compartirlo con otras personas y seguir evolucionándolo después de la graduación como tecnólogo.

## Valor diferencial

Nexo parte de una experiencia real de uso prolongado y de aprendizaje en prompt engineering y agentes. Su diferencia no es generar prompts genéricos, sino ayudar a estructurar la intención, detectar información faltante, refinar con criterio y conservar el conocimiento producido.

## Usuarios objetivo

- Personas que usan IA y quieren mejorar sus instrucciones.
- Estudiantes y profesionales que necesitan prompts reutilizables.
- Usuarios que crean skills para asistentes de IA.
- Personas que quieren convertir un prompt validado en una capacidad reutilizable.

## Capacidades estratégicas

### Núcleo inicial

- Creador de prompts.
- Diagnóstico, refinamiento y variantes.
- Creador de Agent Skills.
- Proyectos, versiones e historial persistente.

### Evolución prevista

- Conexión del proveedor de IA que el usuario elija.
- Evaluación de prompts con casos de prueba.
- Conversión de un prompt refinado y evaluado en una skill.
- Nuevos módulos sin reescribir el núcleo.
- Importación y exportación de proyectos.
- Recuperación entre dispositivos mediante cuenta y base de datos.

## Principios de arquitectura de producto

- Diseñar para evolución, no para una demo de una sola pantalla.
- Separar dominio, proveedor de IA, persistencia y presentación.
- Evitar bloquear el producto a Claude, OpenAI o Gemini.
- Mantener contratos estables para prompts, versiones, evaluaciones y skills.
- Entregar por fases, pero sin tomar decisiones de una demo que impidan el objetivo robusto.
- La robustez incluye seguridad, privacidad, recuperación de datos, pruebas y mantenibilidad.

## Decisión de alcance (2026-12-10)

Andrés retiró el Creador de informes del producto. [SPEC-REPORT-001](../../specs/reports-creator/SPEC.md) queda como `superseded`.

## Alcance y fases

Las fases son una estrategia de entrega, no límites del producto:

1. Reconstruir y estabilizar los flujos recuperados.
2. Crear la base de producto: cuentas, proyectos, persistencia y proveedor desacoplado.
3. Consolidar el creador de prompts.
4. Añadir evaluación y trazabilidad de resultados.
5. Conectar prompts evaluados con skills.
6. Expandir módulos futuros.
