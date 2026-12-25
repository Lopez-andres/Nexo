# Desarrollo

[← Volver al README](../../README.md) · [Guía para contribuir](../../CONTRIBUTING.md)

## Estructura

```text
src/
  domain/            Entidades, reglas y puertos. Sin dependencias externas.
  application/       Casos de uso de prompts y skills.
  infrastructure/    Adaptadores: Prisma, IA y autenticación.
    composition.ts   Único punto donde la aplicación conecta casos de uso con Prisma.
  config/            Lectura y validación de variables de entorno.
  health/            Comprobación de salud.
  app/               Next.js: login, prompts, skills, /api/ai, /api/auth y /api/health.
prisma/              Esquema y migraciones.
tests/               Unitarias, integración, navegador y contratos compartidos.
specs/               Contrato funcional de cada módulo.
docs/                Decisiones, contexto, auditorías y método.
```

## Rutas

| Ruta | Qué hace |
|---|---|
| `/login` | Entrada con Google. En modo local lleva a `/prompts`. |
| `/prompts` | Prompt base e historial por fecha. `/` lleva aquí. |
| `/prompts/<id>` | Estudio: preguntas y texto del prompt. |
| `/skills` | Creador de skills. |

### Comprobación de salud

```bash
curl http://localhost:3000/api/health
```

```json
{"status":"ok","service":"nexo","timestamp":"…","checks":{"database":"up"}}
```

- Responde `200` mientras la aplicación esté en marcha.
- `status` es `ok` si todas las dependencias responden, o `degraded` si alguna falla.
- `checks.database` puede valer `up`, `down`, `not_configured` o `misconfigured`.
- Nunca incluye URLs, valores de configuración ni mensajes internos de error.

## Pruebas

| Comando | Qué verifica | Necesita base de datos |
|---|---|---|
| `npm run typecheck` | Comprobación estática de TypeScript. | No |
| `npm test` | Pruebas unitarias: dominio, casos de uso, sesiones de prompts y skills, acciones del servidor, contrato del repositorio en memoria, configuración, salud y separación de capas. | No |
| `npm run test:integration` | Repositorio PostgreSQL (mismo contrato), límite de 10 prompts, muchas peticiones a la vez, migraciones y salud con base real. | Sí (`TEST_DATABASE_URL`) |
| `npm run test:all` | Las dos suites anteriores. | Sí |
| `npm run test:e2e` | Recorridos en Chrome contra la versión compilada, con un proveedor de IA simulado. Incluye unas semillas Monkey. | Sí |
| `npm run test:monkey` | Uso al azar más largo: `MONKEY_SEED=42 MONKEY_ACTIONS=1000 npm run test:monkey`. | Sí |
| `npm run build` | Compilación de producción de Next.js. | No |

Las pruebas usan siempre un proveedor de IA simulado: no gastan tokens ni necesitan claves.

Antes de cada ejecución, `npm run test:integration` **borra el esquema de la base de pruebas
y aplica todas las migraciones desde cero**. Así se comprueba que las migraciones son
reproducibles y que el esquema resultante coincide con `prisma/schema.prisma`. Por seguridad,
se niega a ejecutarse si el nombre de la base no termina en `_test`.

## Calidad en cada cambio

GitHub Actions revisa cada pull request ([`ci.yml`](../../.github/workflows/ci.yml)). No usa secretos: la IA y Google
están simulados.

| Trabajo | Qué bloquea |
|---|---|
| Tipos y pruebas | Errores de TypeScript, pruebas unitarias y de integración con PostgreSQL, y cobertura bajo el mínimo. |
| Compilación y navegador | Que no compile o que falle un recorrido, el contraste, un tamaño de pantalla o el inicio de sesión. |
| Dependencias | Avisos críticos en las dependencias de producción. |
| Análisis de seguridad | CodeQL, en cada cambio y cada semana. |

Dependabot propone las actualizaciones cada semana.

## Migraciones

El esquema vive en [`prisma/schema.prisma`](../../prisma/schema.prisma) y las migraciones
versionadas en [`prisma/migrations/`](../../prisma/migrations).

| Comando | Uso |
|---|---|
| `npm run db:deploy` | Aplica las migraciones pendientes (desarrollo y CI). |
| `npm run db:amplify` | Copia las migraciones nuevas a `migrations/`, que es lo que aplica Amplify. |
| `npm run db:status` | Muestra las migraciones aplicadas y las pendientes. |
| `npm run db:migrate -- --name <cambio>` | **Solo desarrollo**: crea una migración nueva a partir de los cambios en `schema.prisma` y la aplica. |
| `npm run db:generate` | Regenera el cliente Prisma en `src/generated/prisma` (no se versiona). |

Para crear una migración: edita `schema.prisma`, ejecuta `npm run db:migrate -- --name <cambio>`,
revisa el SQL generado, ejecuta `npm run db:amplify` y `npm run test:integration`, y versiona los dos archivos
nuevos. Una migración ya desplegada no se edita: Amplify la rechaza.
