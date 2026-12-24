# QUALITY-001: Mejoras de calidad pendientes

**Estado:** aplazadas por Andrés (2026-12-23) hasta cerrar la iteración de despliegue e inicio de sesión.
**Antes de empezar cada una:** especificación o tarea propia; las marcadas con «permiso» cambian ajustes del repositorio o usan un servicio externo.

| # | Mejora | Para qué | Permiso |
|---|---|---|---|
| 1 | Proteger `main` y exigir el pipeline | Que nada se integre con una prueba fallida | Sí, ajuste de GitHub |
| 2 | Grafo de dependencias y correcciones de Dependabot | Avisos de vulnerabilidades y revisión de dependencias en cada PR | Sí, ajuste de GitHub |
| 3 | SonarQube Cloud | Duplicación, complejidad y deuda en cada PR | Sí, servicio externo |
| 4 | Accesibilidad automática con axe en Playwright | Detectar fallos que la prueba de contraste no cubre | No |
| 5 | Sentry | Conocer los errores de producción, sin enviar prompts | Sí, servicio externo |
| 6 | Límite de uso de IA por persona | Controlar el gasto; obligatorio antes de abrir Nexo a otros | No |
| 7 | Ejemplos fijos para medir las respuestas de la IA | Comparar calidad al cambiar de modelo o de instrucciones | No, pero gasta tokens |
| 8 | Comparación visual de pantallas con Playwright | Detectar cambios de diseño no buscados | No |
| 9 | Lighthouse en el pipeline | Vigilar rendimiento y buenas prácticas | No |
| 10 | Entorno de pruebas y copias de la base | Probar sin tocar datos reales y poder recuperarlos | Sí, puede tener coste |
