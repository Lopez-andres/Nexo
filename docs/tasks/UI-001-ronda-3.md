# UI-001, ronda 3: correcciones y funciones que faltan

Complementa `UI-001-ronda-2.md` y `UI-001-figma-brief.md`. Conserva el estilo actual de escritorio: va bien.

**Decisión de Andrés:** Informes sale del producto (SPEC-REPORT-001 `superseded`). Quítalo de las barras (también en móvil) y no diseñes sus pantallas. La navegación queda `Prompts · Skills`. Balance y Repaso siguen fuera.

**Referencia:** `docs/design/artefacto/nexo.html`. Si no está, dilo en el reporte y apóyate en capturas que Andrés te dé; no inventes la disposición.

## Fase A. Correcciones (entregar y detenerse)

Escritorio:
1. Casillas de verificación, no radios: la respuesta es de selección múltiple (PROMPT-003).
2. Entrada: columna centrada de 720 px como máximo.
3. Trabajo: contenedor de 1180 px como máximo.
4. Agrega las pestañas `Secciones · Técnicas · Diagnóstico · Variantes` y marca `Propuesta` en las tres últimas.
5. Hoja del resultado: encabezados de sección con barra lateral, y desplegables `Parámetros sugeridos`, `Variables` y `Ficha de registro` (`Propuesta`).
6. "seis secciones" pasa a "siete secciones".
7. Selector de versión con flecha hacia abajo.
8. Campo de la entrada de Skills: altura similar al de Prompts.
9. Texto auxiliar de 14 px como mínimo.
10. Etiqueta `Propuesta` visible en Skills.

Móvil 390 (rehacer):
11. Barra superior sin texto cortado.
12. Nada se sale del ancho; una sola columna.
13. Píldoras compactas, no óvalos grandes (desplazamiento horizontal o rejilla densa).
14. Mueve las pantallas aprobables a `Flujos`; quita la página `Pendiente · Móvil` cuando esté lista.

## Fase A.2. Pendiente tras la revisión del 2026-12-10 (hacer antes de la B)

1. Móvil sin empezar: cumple los puntos 11 a 14. Aún muestra Informes, radios, barra cortada y tarjetas fuera del ancho.
2. Píldoras de sección: icono, nombre y estado alineados en la misma sangría.
3. SKILL.md: el frontmatter se superpone con el título del archivo y queda pegado al encabezado de la tarjeta.
4. Entrada de Skills: el selector tapa la etiqueta `¿Dónde la vas a usar?`.
5. Hoja del resultado: separación uniforme entre secciones.
6. Skills: quita los desplegables `Parámetros sugeridos`, `Variables` y `Ficha de registro`, salvo que el artefacto los muestre en ese módulo.
7. Lienzo: devuelve los frames `Trabajo` a sus secciones `Prompts · Desktop` y `Skills · Desktop`, junto a su `Entrada`.

## Fase B. Funciones ya construidas en la app (escritorio y móvil)

Lee `specs/prompt-creator/SPEC-PROMPT-002.md`, `SPEC-PROMPT-003.md` y `specs/ai/SPEC-AI-001.md`. Intégralas en la estructura existente, sin pantallas nuevas si caben en las actuales.

1. Campo `Nombre del proyecto` al crear, con su validación.
2. Texto base, historial de versiones y edición manual que crea una versión nueva.
3. Confirmar, editar u omitir cada sección; contador `N de 7 decididas`.
4. Extensión de la respuesta en palabras (50 a 5.000) y control para excluir código, JSON y tablas.
5. `Generar borrador` (deshabilitado con pendientes), vista previa y confirmación antes de guardar.
6. Avisos: análisis desactualizado y borrador de más de 12.000 caracteres.
7. Estados: carga, error recuperable y falta de configuración de la IA. En una fila aparte, solo el componente que cambia.

## Fase C. Pendiente de spec (todo con etiqueta `Propuesta`)

1. Marcadores `[DATO: …]` y aviso al copiar si faltan.
2. Criterios de calidad observables en la salida.
3. Exportar y descargar.
4. Validación del `SKILL.md`.

Quedan para una ronda posterior, no las diseñes: cuentas, conexión de proveedor, casos de evaluación, convertir prompt en skill, importar y exportar proyectos.

## Reglas

- Solo Figma: sin código ni cambios en specs.
- Detente al final de cada fase y espera la revisión de Andrés.
- Reporte: qué cambiaste, qué no pudiste y dudas.
