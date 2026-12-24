# Nexo

[![CI](https://github.com/Lopez-andres/Nexo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Lopez-andres/Nexo/actions/workflows/ci.yml)
[![Licencia](https://img.shields.io/badge/licencia-Apache--2.0-0c6647)](LICENSE)

Convierte una idea en un prompt completo o en una Agent Skill lista para usar, paso a paso y con ayuda de la IA.

![Estudio de prompts: preguntas a la izquierda y el texto del prompt a la derecha](docs/images/estudio.png)

## Qué hace

- **Prompts.** La IA analiza tu texto, pregunta solo lo que falta con opciones y escribe el prompt. Hay un solo
  texto, que se guarda solo. Se conservan los últimos 10.
- **Skills.** Opciones para cada parte y un `SKILL.md` con las prácticas de Claude Code, Codex, Google Antigravity
  u otra herramienta. No se guarda: se descarga.
- **Cuentas.** Inicio de sesión con Google; cada persona ve solo sus prompts. En tu equipo puedes usarlo sin cuenta.
- **IA.** API de Anthropic o, solo para uso personal en tu equipo, el Claude Code que ya tengas instalado
  ([ADR-007](docs/architecture/ADR-007-claude-code-local-provider.md)).

Hecho con TypeScript, Next.js, PostgreSQL y Prisma ([ADR-002](docs/architecture/ADR-002-initial-stack.md)).

## Empezar

Necesitas Node.js 20.19 o superior y PostgreSQL 17; lo más simple es Docker con Docker Compose.

```bash
git clone https://github.com/Lopez-andres/Nexo.git nexo
cd nexo
npm install                      # dependencias y cliente Prisma
cp .env.example .env             # configuración local; nunca se versiona
docker compose up -d --wait db   # base de datos local
npm run db:deploy                # migraciones
npm run dev                      # http://localhost:3000, solo desde este equipo
```

Para usar la IA, define en `.env` la API key y el modelo, o `AI_PROVIDER="claude-code"`. Sin proveedor, Nexo
funciona y explica qué falta.

### Como aplicación en macOS

```bash
./scripts/mac/install.sh   # crea /Applications/Nexo.app y su atajo en el Escritorio
```

Al abrirla arranca la base de datos y el servidor (puerto 3100); al cerrarla apaga lo que encendió.
Usa el código y el `.env` de esta carpeta: si la mueves, vuelve a instalarla. Registro: `~/Library/Logs/Nexo.log`.

Por defecto usa la base de Docker. Para gastar mucha menos memoria, prepara una base nativa (copia los datos de Docker, que quedan intactos):

```bash
./scripts/mac/setup-postgres.sh   # PostgreSQL 17 con Homebrew, puerto 5433
```

Para usar `npm run dev` o las pruebas con esa base: `./scripts/mac/nexo-service.sh db-start` (y `db-stop` al terminar).
Para volver a Docker, devuelve el puerto 5432 a las dos URL de `.env` y mueve la carpeta `~/Library/Application Support/Nexo/postgres`; los datos creados en la base nativa no pasan solos.

## Configuración

Las variables se documentan en [`.env.example`](.env.example).

| Variable | Uso | Obligatoria |
|---|---|---|
| `DATABASE_URL` | Base de datos PostgreSQL. | Para persistencia y migraciones. La aplicación inicia sin ella. En Amplify no se define. |
| `TEST_DATABASE_URL` | Base exclusiva de pruebas de integración. Su nombre debe terminar en `_test` porque las pruebas borran su contenido. | Solo para `npm run test:integration`. |
| `ANTHROPIC_API_KEY` | Credencial de Anthropic API. Solo servidor. | Para la IA, salvo con `AI_PROVIDER=claude-code`. |
| `ANTHROPIC_MODEL` | Identificador del modelo que usará el adaptador. Solo servidor. | Igual que la anterior. |
| `ANTHROPIC_BASE_URL` | URL opcional para un proxy o servidor de pruebas. | No. |
| `AI_PROVIDER` | `claude-code` usa el Claude Code instalado en tu equipo, con tu propia cuenta y sin API key. Solo uso personal. | No. |
| `CLAUDE_CODE_BIN`, `CLAUDE_CODE_MODEL` | Ruta del ejecutable y modelo de Claude Code. | No. |

Reglas:

- Si falta una variable, la operación que la necesita falla con un mensaje que indica qué
  variable definir. El mensaje nunca incluye el valor.
- No hay valores por defecto que simulen credenciales. El repositorio no contiene claves de
  proveedores de IA.
- La API key se lee únicamente en el servidor y nunca se envía al navegador.
- Una cuenta de Claude Pro o Max no es una API key. Solo sirve con `AI_PROVIDER=claude-code`, en tu
  equipo y para ti: para atender a otras personas hace falta una API key ([ADR-007](docs/architecture/ADR-007-claude-code-local-provider.md)).
| `AUTH_MODE` | `local`: sin cuenta y solo desde este equipo. `google`: inicio de sesión. Sin valor, nadie entra. | Sí |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Credenciales OAuth de Google Cloud Console. Solo servidor. | Con `AUTH_MODE=google`. |
| `BETTER_AUTH_SECRET` | Firma las sesiones. Genérala con `openssl rand -base64 32`. | Con `AUTH_MODE=google`. |
| `BETTER_AUTH_URL` | Dirección de la aplicación, sin ruta: `http://localhost:3000`. | Con `AUTH_MODE=google`. |
| `AUTH_ALLOWED_EMAILS` | Correos que pueden entrar, separados por comas. `*` admite cualquier cuenta de Google. | Con `AUTH_MODE=google`. |

### Base de datos local con Docker

```bash
docker compose up -d --wait db
```

Levanta PostgreSQL 17 en `127.0.0.1:5432` con dos bases: `nexo` (desarrollo) y `nexo_test`
(pruebas). Solo escucha en localhost y usa autenticación `trust` para no versionar
contraseñas. **Esta configuración es solo para desarrollo local.**

Si usas otro PostgreSQL, crea dos bases y ajusta las URL de `.env`.

## Inicio de sesión con Google

Con `AUTH_MODE="local"` no hace falta nada: Nexo solo responde en este equipo. Para pedir cuenta:

1. En [Google Cloud Console](https://console.cloud.google.com/auth/clients), crea un cliente OAuth de tipo
   «Aplicación web».
2. En «URI de redireccionamiento autorizados» escribe `http://localhost:3000/api/auth/callback/google` y, al
   desplegar, la misma ruta con tu dominio.
3. Escribe en `.env` las cinco variables de la tabla anterior y `AUTH_MODE="google"`.
4. Ejecuta `npm run db:deploy` y reinicia.

Los prompts creados en modo local no pasan a la cuenta de Google. Detalles en
[SPEC-AUTH-001](specs/auth/SPEC-AUTH-001.md) y [ADR-003](docs/architecture/ADR-003-google-sign-in.md).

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

### Análisis con IA

Prompts y Skills usan el proveedor configurado mediante un adaptador interno y piden una salida
estructurada. Sin proveedor, la aplicación sigue funcionando y muestra un error que explica qué falta,
sin perder lo escrito.

Para probarlo localmente, define en `.env` la API key y el modelo, o `AI_PROVIDER="claude-code"`, y
reinicia `npm run dev`. Las pruebas usan siempre un proveedor simulado.

Antes de cada ejecución, `npm run test:integration` **borra el esquema de la base de pruebas
y aplica todas las migraciones desde cero**. Así se comprueba que las migraciones son
reproducibles y que el esquema resultante coincide con `prisma/schema.prisma`. Por seguridad,
se niega a ejecutarse si el nombre de la base no termina en `_test`.

## Calidad en cada cambio

GitHub Actions revisa cada pull request ([`ci.yml`](.github/workflows/ci.yml)). No usa secretos: la IA y Google
están simulados.

| Trabajo | Qué bloquea |
|---|---|
| Tipos y pruebas | Errores de TypeScript, pruebas unitarias y de integración con PostgreSQL, y cobertura bajo el mínimo. |
| Compilación y navegador | Que no compile o que falle un recorrido, el contraste, un tamaño de pantalla o el inicio de sesión. |
| Dependencias | Avisos críticos en las dependencias de producción. |
| Análisis de seguridad | CodeQL, en cada cambio y cada semana. |

Dependabot propone las actualizaciones cada semana.

## Migraciones

El esquema vive en [`prisma/schema.prisma`](prisma/schema.prisma) y las migraciones
versionadas en [`prisma/migrations/`](prisma/migrations).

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

## Despliegue

AWS Amplify publica `main` en producción y las demás ramas en `preview`, cada una con su propia base de datos
([SPEC-DEPLOY-001](specs/deployment/SPEC-DEPLOY-001.md)). La configuración está en [`amplify.jsonc`](amplify.jsonc).

- Cada despliegue aplica `migrations/` antes de compilar. Un `DROP` borra los datos sin pedir confirmación.
- La conexión usa credenciales temporales: no hay `DATABASE_URL` ni contraseña que guardar.
- La Data API y el inicio de sesión del backend están cerrados; Nexo no los usa.
- En el plan gratuito, tras 7 días sin uso el backend se pausa. Se reanuda con
  `aws amplifygen3 backend resume --app nexo`.
- Para probar contra un backend de Amplify en tu equipo: `aws amplifygen3 local run` (necesita Docker).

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

## Cómo se trabaja

Nexo sigue SDD: especificación aprobada, plan técnico, tareas, implementación y evidencia. Empieza por:

- [Contexto del producto](docs/product/context.md)
- [Especificaciones](specs/README.md)
- [Decisiones de arquitectura](docs/architecture/decisions.md)
- [Estrategia de pruebas](docs/testing/estrategia-de-pruebas.md)
- [Flujo SDD](docs/workflow/sdd.md)

Andrés decide producto y alcance; las reglas para agentes de IA están en [AGENTS.md](AGENTS.md).

## Licencia

[Apache-2.0](LICENSE)
