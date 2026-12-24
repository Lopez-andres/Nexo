# SPEC-DEPLOY-001: Base de datos de Amplify para la aplicación publicada

**Estado:** aprobada por Andrés el 2026-12-23
**Prioridad:** alta
**Versión:** 0.1
**Última actualización:** 2026-12-23

## Problema

La aplicación está publicada en Amplify sin base de datos: nadie puede entrar ni guardar.

## Objetivo

Usar el PostgreSQL 17 del backend de Amplify en producción, sin cambiar cómo se desarrolla y prueba en local.

## Alcance

- Añadir el backend de Amplify a la app `nexo`.
- Conectar Prisma con `@aws-amplifygen3/db-js` cuando la base sea la de Amplify.
- Publicar el esquema desde `migrations/`.
- Dejar las tablas de Nexo inaccesibles desde la Data API.
- Cerrar el registro del login gestionado que viene con el backend.

## Fuera de alcance

- Sustituir el Better Auth de Nexo por el login gestionado de Amplify.
- Usar la Data API desde la aplicación.
- Cambios de modelo de datos o de funcionalidad.

## Actores

- Persona autorizada que usa Nexo.
- Quien administra el despliegue (Andrés).

## Flujo principal

1. Un push a `main` inicia el despliegue.
2. Amplify aplica las migraciones pendientes y después construye la aplicación.
3. La aplicación abre conexiones con credenciales temporales de Amplify.

## Estados y transiciones

Base activa → en pausa (7 días sin uso en el plan gratuito) → activa solo tras `aws amplifygen3 backend resume`.

## Reglas de negocio

- Si el entorno trae el backend de Amplify (`AMPLIFY_BACKEND_BRANCH_ARN`, o `AMPLIFY_BACKEND_URL` en este equipo) se usa su base; si no, `DATABASE_URL`.
- El inicio de sesión y sus tablas siguen siendo los de SPEC-AUTH-001.

## Errores y límites

- Una migración fallida detiene el despliegue.
- El SQL destructivo se aplica sin pedir confirmación: se revisa en el PR.
- Volver a una versión anterior del sitio no deshace la base.
- Plan gratuito: pausa por inactividad o al llegar a 1 GiB.

## Persistencia y privacidad

- Todas las tablas de Nexo con RLS activado, sin políticas y sin permisos para `anon` ni `authenticated`.
- La conexión de la aplicación usa `amplify_admin`, que omite RLS: el control por propietario sigue en el código.
- `.secrets/` y `amplify.local.json` no se versionan.
- Las previsualizaciones de PRs desde forks quedan desactivadas (el repositorio es público).

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-DEPLOY-001 | La app publicada con el backend | se consulta `/api/health` | la base figura operativa sin `DATABASE_URL` |
| NEXO-DEPLOY-002 | El entorno local o el CI | se ejecutan la app y las pruebas | usan `DATABASE_URL` como hoy |
| NEXO-DEPLOY-003 | Un servidor con más de una hora activo | abre una conexión nueva | se autentica sin error |
| NEXO-DEPLOY-004 | Una base vacía | se aplican `migrations/` | el esquema coincide con el de `prisma/migrations` |
| NEXO-DEPLOY-005 | La clave publicable del backend | se pide cualquier tabla de Nexo por la Data API | no devuelve ni modifica filas |
| NEXO-DEPLOY-006 | El login gestionado de Amplify | alguien intenta registrarse | se rechaza |
| NEXO-DEPLOY-007 | Una operación con transacción | falla a medias | no quedan datos parciales |
| NEXO-DEPLOY-008 | La base en pausa o caída | se usa la app | hay un error claro, sin detalles internos, y `/api/health` indica `degraded` |
| NEXO-DEPLOY-009 | El repositorio | se revisa | no contiene contraseñas, tokens ni estado local del backend |

## Dependencias

- SPEC-AUTH-001 y ADR-003.
- ADR-005.
- AWS CLI con `aws amplifygen3` y sesión iniciada; Docker para la prueba local del backend.

## Preguntas abiertas

Ninguna. Resueltas al implementar:

- `db-js` pide la contraseña en cada conexión nueva y renueva el token un minuto antes de que caduque (NEXO-DEPLOY-003).
- El login gestionado no se puede quitar; se desactivan todos sus métodos de entrada.

## Notas de implementación

Plan y tareas en `docs/tasks/DEPLOY-001-brief.md`.
