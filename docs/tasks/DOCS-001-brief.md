# DOCS-001 · README y documentación pública

Pedido por Andrés el 2026-12-25: guía de instalación fácil y gráfica, y documentación de GitHub profesional, para que
otras personas usen Nexo en su equipo.

## Criterios de aceptación

1. Los pasos del README funcionan en una copia limpia del repositorio.
2. El README muestra el producto y deja la referencia técnica en `docs/guia/`, sin perder contenido.
3. La versión de Node coincide con `package.json`.
4. ADR-007 y el README dicen lo mismo sobre Claude Code.
5. Existen guía para contribuir, política de seguridad y formularios de issues.
6. Todos los enlaces e imágenes locales existen.

Fuera de alcance: conector para IA local, README en inglés y cambios de código.

## Resultado (2026-12-25)

| Criterio | Evidencia |
| --- | --- |
| 1 | Copia limpia desde GitHub en macOS: `npm install` y base de datos en 37 s, migraciones en 4 s, `/api/health` con la base activa y un prompt y una skill reales terminados con Claude Code. En Linux solo corre la CI; Windows, sin probar. |
| 2 | Portada, demo y capturas en `docs/images/`; referencia técnica en `docs/guia/`. |
| 3 | README y `package.json` piden Node 22.12 o superior. |
| 4 | ADR-007 actualizado: cada persona usa su propio Claude Code, en su equipo. |
| 5 | `CONTRIBUTING.md`, `SECURITY.md` y `.github/ISSUE_TEMPLATE/`. |
| 6 | Enlaces y anclas locales revisados; los 7 enlaces externos responden 200. |

Pruebas unitarias: 733 aprobadas.

Pendiente:

- Activar el reporte privado de vulnerabilidades en GitHub; sin eso no funciona el enlace de `SECURITY.md`.
- Aclarar con Anthropic si una app de terceros puede usar la suscripción de Claude Code de cada persona.
