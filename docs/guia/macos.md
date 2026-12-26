# Nexo como aplicación de macOS

[← Volver al README](../../README.md)

Abre Nexo con un clic, en su propia ventana y sin usar la terminal. Al cerrarla se apaga todo lo que encendió.

## Requisitos

- Haber seguido la [instalación](../../README.md#instalación) del README.
- Herramientas de línea de comandos de Xcode: `xcode-select --install`.
- Para la base nativa (opcional): un Mac con Apple Silicon y [Homebrew](https://brew.sh/es/).

## 1. Crea la aplicación

```bash
./scripts/mac/install.sh
```

Crea `/Applications/Nexo.app` y un atajo en el Escritorio.

> [!IMPORTANT]
> La aplicación usa el código y el `.env` de esta carpeta. Si la mueves, ejecuta de nuevo `install.sh`.

## 2. Gasta menos memoria (opcional)

Por defecto, Nexo usa la base de datos de Docker. Con PostgreSQL nativo, Nexo abierto y en reposo pasa de unos 2,2 GB a
unos 0,35 GB (medido en un Mac con 16 GB).

```bash
./scripts/mac/setup-postgres.sh
```

- Instala PostgreSQL 17 con Homebrew si falta y crea una base propia en el puerto 5433.
- Copia los datos de Docker, que quedan intactos, y comprueba que coincidan.
- Cambia el puerto en tu `.env`.

## Uso diario

| Quieres | Haz |
|---|---|
| Abrir o cerrar Nexo | Abre la aplicación; ciérrala con ⌘Q o el botón rojo. |
| Usar `npm run dev` o las pruebas con la base nativa | `./scripts/mac/nexo-service.sh db-start`, y `db-stop` al terminar. |
| Ver qué falló | Abre `~/Library/Logs/Nexo.log`. |

La aplicación escucha en el puerto 3100. La primera vez, y tras cambiar el código, tarda más porque compila.

## Volver a Docker

1. Devuelve el puerto `5432` a las dos URL de `.env`.
2. Mueve a otro sitio la carpeta `~/Library/Application Support/Nexo/postgres`.

Los datos creados en la base nativa no pasan solos a Docker.
