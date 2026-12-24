# LOCAL-APP-001 · Nexo como aplicación de macOS

Pedido y aprobado por Andrés el 2026-12-24: abrir Nexo con un clic, sin comandos, en su Mac.

## Criterios de aceptación y resultado (2026-12-24)

1. Un icono en Aplicaciones y en el Escritorio abre Nexo en su propia ventana. **Cumple.**
2. Con todo apagado, arranca Docker, la base y el servidor solo (14–44 s). **Cumple.**
3. Funciona con la suscripción de Claude abriéndolo como lo haría Finder. **Cumple** (Sonnet 5.6, base de pruebas).
4. Al cerrar apaga el servidor y lo que haya encendido (12–13 s). **Cumple** (cierre por señal; ⌘Q y el botón rojo usan la misma ruta, sin probar a mano).
5. Antes de aplicar una migración pendiente hace un respaldo. **Sin probar** (no había migraciones pendientes).
6. «Copiar» y «Descargar» dentro de la ventana. **Sin probar**: requiere hacer clic en la aplicación.

## Plan y archivos

- `scripts/mac/nexo-service.sh`: arranque y apagado (compila solo si cambió el código).
- `scripts/mac/Nexo.swift`: ventana nativa (WKWebView), menús y descargas.
- `scripts/mac/icon.swift` e `install.sh`: icono, paquete firmado localmente y atajo.

Fuera de alcance: distribuir la aplicación a otras personas, firma de Apple y autoarranque al iniciar sesión.
