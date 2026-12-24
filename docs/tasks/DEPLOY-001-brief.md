# DEPLOY-001: plan de la base de datos de Amplify

Especificación: `specs/deployment/SPEC-DEPLOY-001.md`. Aprobada por Andrés el 2026-12-23.

## Previo (Andrés)

- Instalar AWS CLI e iniciar sesión (`aws login`).

## Tareas

| # | Tarea | Archivos | Criterios |
|---|---|---|---|
| T1 | Instalar `db-js` y comprobar en sus tipos cómo renueva el token | `package.json` | 003 |
| T2 | Elegir el conector según el entorno | `src/infrastructure/persistence/prisma-client.ts`, `src/config/env.ts`, pruebas | 001, 002, 003, 008 |
| T3 | Generar `migrations/` desde Prisma, activar RLS y probar que coinciden | `migrations/`, pruebas de migración | 004, 005 |
| T4 | Crear la configuración del backend (`aws amplifygen3 local init --type fullstack --app nexo`), cerrar registro e ignorar estado local; comprobar que no cambia el build actual | `amplify.jsonc`, `.gitignore` | 006, 009 |
| T5 | Probar en local con `local run` y `local migration apply` | — | 004, 005, 006, 007 |
| T6 | Desactivar previsualizaciones de forks, crear el backend, desplegar y verificar | consola/CLI, `README.md`, `.env.example` | 001, 005, 006, 008 |

## Verificación

`npm test`, pruebas de integración y E2E como hoy; en producción, `/api/health`, inicio de sesión y una consulta a la Data API que debe quedar vacía o rechazada.

## Evidencia (2026-12-23)

| Criterio | Resultado | Cómo se comprobó |
|---|---|---|
| 001 | Cumple en `preview` | `/api/health` responde `up` sin `DATABASE_URL` |
| 002 | Cumple | 811 pruebas unitarias y de integración y 68 de navegador con `DATABASE_URL` |
| 003 | Sin observar más de una hora | El conector entrega la contraseña por conexión y la renueva antes de caducar |
| 004 | Cumple | Seis migraciones en una base vacía; `prisma migrate diff` sin diferencias; prueba de copia |
| 005 | Cumple en `preview` | La clave publicable recibe `42501` al leer y escribir en las diez tablas |
| 006 | Cumple en `preview` | Registro y entrada con contraseña desactivados; sin proveedores |
| 007 | Cumple en local | Transacción interrumpida sin filas, y contrato del repositorio, sobre el backend local |
| 008 | Cumple en local | Base congelada: `degraded`; se recupera sin reiniciar, también si falla la primera conexión |
| 009 | Cumple | Prueba de `.gitignore` y revisión de los archivos nuevos |

Pendiente: desplegar en producción.
