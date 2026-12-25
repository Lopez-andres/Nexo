# Contribuir a Nexo

Gracias por ayudar. Puedes avisar de un error, proponer una idea, mejorar la documentación o enviar código.

## Antes de escribir código

- **Errores y documentación:** abre un pull request directamente.
- **Funciones nuevas o cambios de comportamiento:** abre primero un [issue](https://github.com/Lopez-andres/Nexo/issues/new/choose).
  Nexo trabaja con especificaciones: primero se acuerda qué debe hacer y luego se construye
  ([método](docs/workflow/sdd.md)). Andrés decide el producto y el alcance.

## Prepara tu entorno

1. Haz un *fork* y sigue la [instalación](README.md#instalación) con tu copia.
2. Crea una rama con un nombre que diga qué cambia: `feat/…`, `fix/…`, `docs/…` o `test/…`.
3. Consulta la [guía de desarrollo](docs/guia/desarrollo.md) para la estructura, las pruebas y las migraciones.

## Comprueba tu cambio

```bash
npm run typecheck
npm run test:all
npm run test:e2e     # si tocas pantallas; necesita Google Chrome
```

Las pruebas usan una IA simulada: no necesitas clave ni gastan tokens. Borran la base `nexo_test`, no la tuya.

## Envía el pull request

- Un tema por pull request, con cambios pequeños.
- Añade o ajusta pruebas si cambia el comportamiento.
- Mensajes de commit en inglés y con prefijo: `feat:`, `fix:`, `docs:`, `test:` o `chore:`.
- Incluye capturas en 390 y 1280 px si cambia el aspecto.
- No subas claves, archivos `.env` ni datos personales. En ejemplos y pruebas, usa datos ficticios.

GitHub Actions revisa cada pull request. Todo debe estar en verde antes de integrarlo.

## Trato

Sé amable, critica el código y no a la persona, y asume buena intención. Se retirarán los mensajes ofensivos o discriminatorios.

## Licencia

Al contribuir aceptas que tu aporte se publique con la licencia [Apache 2.0](LICENSE) del proyecto.
