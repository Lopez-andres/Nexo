# ADR-005: Base de datos del backend de Amplify

**Estado:** Aprobada
**Fecha:** 2026-12-23
**Decisores:** Andrés

## Contexto

La aplicación ya se publica con AWS Amplify y necesita PostgreSQL. Usa Prisma 7 y su propio Better Auth.

## Decisión

Usar el PostgreSQL 17 del backend de Amplify, conectado con `@aws-amplifygen3/db-js` y el adaptador de Prisma. Se conserva el Better Auth de Nexo.

## Opciones consideradas

| Opción | Complejidad | Coste | Mantenimiento | Riesgo |
|---|---|---|---|---|
| Base de Amplify (elegida) | Media: conexión propia y copia de las migraciones | Incluida en el plan gratuito | Dos carpetas de migraciones | Pausa por inactividad; login gestionado sin uso |
| PostgreSQL externo | Baja: solo `DATABASE_URL` | Plan gratuito de un tercero | Una sola carpeta | Otra cuenta y otro proveedor |

## Trade-offs

Todo queda en AWS a cambio de más código y de depender del formato de migraciones de Amplify.

## Consecuencias

- El backend trae el login gestionado; se cierra su registro y no se usa.
- En el plan gratuito, tras 7 días sin uso hay que reanudar a mano; una visita no lo despierta.
- `prisma/migrations` sigue siendo el origen; `migrations/` lo replica para Amplify.

## Requisitos afectados

SPEC-DEPLOY-001.

## Acción pendiente

Ninguna.
