# Validación del inicio de sesión

**Fecha:** 2026-12-23
**Alcance:** SPEC-AUTH-001, pantallas a cuatro tamaños e integración continua. Rama `feat/login`.

## Comprobado en este equipo

| Verificación | Resultado |
|---|---|
| `npm run typecheck` | sin errores |
| Unitarias | 725 aprobadas |
| Integración con PostgreSQL | 79 aprobadas, 13 de ellas del recorrido con Google simulado |
| Playwright contra la versión compilada | 68 casos aprobados, 9 del inicio de sesión |

En la primera pasada de Playwright falló una prueba Monkey (semilla 2): Chrome pedía `/favicon.ico` y recibía 404. Se añadió el archivo y las cuatro semillas pasaron en la repetición.

## Trazabilidad

| Criterio | Prueba |
|---|---|
| NEXO-AUTH-001 | `tests/unit/config/auth-env.test.ts` |
| NEXO-AUTH-002 | `auth-env.test.ts`, `tests/e2e/login.spec.ts` |
| NEXO-AUTH-003, 004, 008, 009 | `tests/integration/google-auth.test.ts` |
| NEXO-AUTH-005 | `tests/unit/app/login.test.ts`, `login.spec.ts` |
| NEXO-AUTH-006 | `tests/unit/architecture/access.test.ts`, `tests/unit/app/ai-request.test.ts`, `login.spec.ts` |
| NEXO-AUTH-007 | `tests/unit/application/owned-prompt-projects.test.ts`, `login.spec.ts` |
| NEXO-AUTH-010 | `login.test.ts`, `google-auth.test.ts`, `login.spec.ts` |
| NEXO-AUTH-011 | `login.spec.ts`: entrada, Prompts, estudio, cuenta y Skills a 390, 768, 1280 y 1440 px en los dos temas |

## Corregido durante la validación

- En 390 px la cuenta quedaba fuera de la barra.
- La biblioteca desactiva la comprobación de origen si detecta un entorno de pruebas; ahora está activada de forma explícita.
- Faltaba `favicon.ico`.
- La primera ejecución en GitHub encontró un fallo anterior a este cambio (Monkey, semilla 4): con la ventana baja y la IA escribiendo, la hoja empujaba la página. Ahora se desplaza por dentro, con su prueba en `tests/e2e/prompts.spec.ts` (NEXO-UI-029).
- GitHub rechazó la revisión de dependencias nuevas (403); lo más probable es que el grafo de dependencias del repositorio esté apagado. Se retiró ese paso; queda `npm audit`, que falla con avisos críticos en producción.

## Sin comprobar

- Entrada real con Google: faltan las credenciales.
- Despliegue: el comportamiento de la IP detrás del proxy de Amplify.
- Avisos altos de `npm audit` en `effect` y `mysql2`: llegan con la herramienta de línea de comandos de Prisma y se corrigen con Prisma 8, que el adaptador de sesiones aún no admite. Nexo no usa MySQL.
