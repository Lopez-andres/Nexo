# Política de seguridad

## Versión con soporte

Solo recibe correcciones la última versión de `main`.

## Cómo avisar

**No abras un issue público.** Usa el [aviso privado de GitHub](https://github.com/Lopez-andres/Nexo/security/advisories/new) e incluye:

- qué ocurre y qué podría conseguir un atacante;
- los pasos para reproducirlo;
- la versión o el commit, y tu sistema.

No envíes claves reales, prompts ni datos de otras personas. Recibirás la respuesta en ese mismo aviso; por favor, espera a que haya
corrección antes de publicarlo.

## Qué interesa más

- Acceso a prompts de otra cuenta o entrada sin autorización.
- Fuga de claves, sesiones o texto de los usuarios.
- Llamadas a la IA hechas desde otro sitio o por alguien sin acceso.
- Ejecución de comandos a través del proveedor local.

## Al instalar Nexo

- El modo `AUTH_MODE="local"` y la base de `docker compose` no piden contraseña: son solo para tu equipo. No los expongas a la red.
- Guarda las claves en `.env`, que Git ignora.
