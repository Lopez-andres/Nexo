# LOCAL-APP-002 · Base de datos sin Docker para la aplicación de macOS

Pedido y aprobado por Andrés el 2026-12-24: reducir la memoria que consume Nexo abierto (~2,2 GB, ~2 GB de Docker).

## Criterios de aceptación

1. Nexo.app arranca y apaga un PostgreSQL 17 nativo, sin abrir Docker.
2. Los datos actuales se copian y los conteos de todas las tablas coinciden.
3. La base de Docker queda intacta para poder volver.
4. Las pruebas pasan contra la base nativa.
5. Al cerrar Nexo no queda PostgreSQL corriendo.
6. Quien no prepare la base nativa sigue usando Docker.

## Plan y archivos

- `scripts/mac/setup-postgres.sh`: instala PostgreSQL con Homebrew, crea la base propia de Nexo (puerto 5433, solo 127.0.0.1) y copia los datos de Docker.
- `scripts/mac/nexo-service.sh`: usa la base nativa si existe; si no, Docker. Añade `db-start` y `db-stop`.
- `.env` local (no versionado): `DATABASE_URL` y `TEST_DATABASE_URL` pasan al puerto 5433.
- `README.md`: cómo prepararla y cómo volver a Docker.

Fuera de alcance: cambiar CI, `compose.yaml` o producción.

## Resultado (2026-12-24)

1. **Cumple:** con todo apagado, la aplicación responde en 1–2 s y Docker no se abre (sin contar una recompilación tras cambiar el código).
2. **Cumple:** las 11 tablas tienen las mismas filas (10 prompts, 1 usuario).
3. **Cumple:** el volumen de Docker no se modificó.
4. **Cumple:** 733 unitarias, 79 de integración y 68 de interfaz.
5. **Cumple:** al cerrar no queda servidor ni base escuchando (1 s).
6. **Sin probar:** el camino con Docker no cambió de comportamiento, pero no se volvió a ejecutar tras el cambio.

Memoria abierta y en reposo: unos 0,35 GB (antes ~2,2 GB).
