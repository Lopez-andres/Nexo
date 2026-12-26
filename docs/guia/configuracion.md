# Configuración

[← Volver al README](../../README.md)

Todo se define en el archivo `.env`, que sale de copiar [`.env.example`](../../.env.example). Tras cambiarlo, reinicia Nexo.

## Base de datos e IA

| Variable | Uso | Obligatoria |
|---|---|---|
| `DATABASE_URL` | Base de datos PostgreSQL. | Para persistencia y migraciones. La aplicación inicia sin ella. En Amplify no se define. |
| `TEST_DATABASE_URL` | Base exclusiva de pruebas de integración. Su nombre debe terminar en `_test` porque las pruebas borran su contenido. | Solo para `npm run test:integration`. |
| `ANTHROPIC_API_KEY` | Credencial de Anthropic API. Solo servidor. | Para la IA, salvo con `AI_PROVIDER=claude-code`. |
| `ANTHROPIC_MODEL` | Identificador del modelo que usará el adaptador. Solo servidor. | Igual que la anterior. |
| `ANTHROPIC_BASE_URL` | URL opcional para un proxy o servidor de pruebas. | No. |
| `AI_PROVIDER` | `claude-code` usa el Claude Code instalado en tu equipo, con tu propia cuenta y sin API key. Solo uso personal. | No. |
| `CLAUDE_CODE_BIN`, `CLAUDE_CODE_MODEL` | Ruta del ejecutable y modelo de Claude Code. | No. |

## Acceso

| Variable | Uso | Obligatoria |
|---|---|---|
| `AUTH_MODE` | `local`: sin cuenta y solo desde este equipo. `google`: inicio de sesión. Sin valor, nadie entra. | Sí |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Credenciales OAuth de Google Cloud Console. Solo servidor. | Con `AUTH_MODE=google`. |
| `BETTER_AUTH_SECRET` | Firma las sesiones. Genérala con `openssl rand -base64 32`. | Con `AUTH_MODE=google`. |
| `BETTER_AUTH_URL` | Dirección de la aplicación, sin ruta: `http://localhost:3000`. | Con `AUTH_MODE=google`. |
| `AUTH_ALLOWED_EMAILS` | Correos que pueden entrar, separados por comas. `*` admite cualquier cuenta de Google. | Con `AUTH_MODE=google`. |

## Reglas

- Si falta una variable, la operación que la necesita falla con un mensaje que indica qué
  variable definir. El mensaje nunca incluye el valor.
- No hay valores por defecto que simulen credenciales. El repositorio no contiene claves de
  proveedores de IA.
- La API key se lee únicamente en el servidor y nunca se envía al navegador.
- Una cuenta de Claude Pro o Max no es una API key. Solo sirve con `AI_PROVIDER=claude-code`, en tu
  equipo y para ti: para atender a otras personas hace falta una API key ([ADR-007](../architecture/ADR-007-claude-code-local-provider.md)).

## Base de datos local con Docker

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
[SPEC-AUTH-001](../../specs/auth/SPEC-AUTH-001.md) y [ADR-003](../architecture/ADR-003-google-sign-in.md).
