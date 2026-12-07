# ADR-002: Base técnica inicial de Nexo

**Estado:** aprobada
**Fecha:** 2026-11-14
**Decisor:** Andrés, 2026-11-14

## Contexto

El repositorio contiene la documentación del producto, pero todavía no tiene una aplicación ejecutable. Nexo necesita una base que permita construir el creador de prompts y, después, persistencia, cuentas, proveedores de IA, evaluaciones y skills sin rehacer el núcleo.

## Propuesta

- TypeScript como lenguaje común.
- Next.js como aplicación web full-stack inicial.
- PostgreSQL como base de datos principal.
- Prisma como acceso tipado a datos y migraciones.
- Contratos internos para separar dominio, persistencia y proveedores de IA.

La elección de autenticación, proveedor de despliegue y proveedor inicial de IA queda fuera de esta decisión hasta cerrar sus requisitos de seguridad, privacidad y coste.

## Razones

- Permite entregar una aplicación web y sus rutas de servidor dentro de un mismo proyecto.
- TypeScript protege los contratos entre UI, dominio, persistencia y proveedor.
- PostgreSQL se ajusta a proyectos, versiones, usuarios y futuras evaluaciones relacionadas.
- Prisma reduce el riesgo de inconsistencias entre el modelo de dominio y el esquema persistente.

## Consecuencias

### Positivas

- Inicio rápido con una sola aplicación desplegable.
- Base preparada para persistencia real y relaciones entre módulos.
- Evolución gradual hacia adaptadores de IA y evaluación.

### Costes y riesgos

- Requiere definir configuración de entorno, migraciones y estrategia de despliegue.
- La autenticación y la gestión de secretos todavía necesitan decisiones específicas.
- La propuesta debe revisarse antes de comprometer dependencias externas.

## Alternativa descartada por ahora

Separar desde el primer día un frontend y un backend independientes. Podría ser útil más adelante, pero aumentaría la configuración y el coste de la primera construcción sin aportar valor inmediato al flujo vertical inicial.
