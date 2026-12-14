# Brief para Codex: diseño de la UI de Nexo en Figma

**Estado:** encargado por Andrés. Exploración de diseño: no autoriza cambios de código ni de alcance.
**Rol:** Codex diseña. Andrés evalúa y corrige.

## Archivos de Figma

- **Trabajar solo en:** archivo de Figma **Nexo** (hoy tiene una sola página vacía o inicial, `Page 1`).
- **Referencia de estructura, solo lectura:** archivo de Figma **Café Smart — Entrega 1 de móviles**. No lo modifiques. Se copia la organización, no la marca, colores ni contenido de Café Smart.

## Fuentes, en este orden de autoridad

1. `specs/` y `docs/product/` (qué hace Nexo). Lee también `AGENTS.md`.
2. Material de la materia **Diseño de Interfaces** (cómo debe verse y comportarse). Es la base de las decisiones de UX/UI. Está en la carpeta de Drive **Diseño de Interfaces** (solo lectura). Son 11 archivos Markdown: `Accesibilidad_y_Lenguaje_Inclusivo`, `DCU`, `Diseño_de_Apoyos_Visuales`, `Forms_y_Estados`, `Informes_IEEE`, `Instrucciones_y_Tutoriales`, `Jerarquía_y_Validación`, `Storytelling`, `Usabilidad_y_Diseño_Responsivo`, `Visualizaciones_y_Referencias`, `Voz_y_Tono`. Léelos todos. Si Andrés dejó copias en `docs/design/fuentes/`, usa esas. **Si no puedes leer los 11, detente y pídelo.** No los sustituyas con conocimiento general ni los commitees.
3. La UI actual en `src/app/` como punto de partida, no como límite.

## Antes de diseñar

Lee el material de la materia y escribe `docs/design/principios-ui.md`: reglas aplicables a Nexo, cada una con su fuente (documento y página o sección) y cómo se verifica. Si una regla de la materia contradice una spec, repórtalo y no la resuelvas tú.

## Estructura de páginas (igual que Café Smart)

1. **Portada**: portada con nombre, descripción, tabla de contenido de la guía y tabla de medidas base (anchos, márgenes, zona táctil, fuente, idioma).
2. **Design System**: `01 Colores`, `02 Tipografía`, `03 Espaciado`, `04 Íconos`, `05 Componentes`, `06 Patrones`, `07 Microcopy`, `08 Accesibilidad`, `09 Nombres`.
3. **Flujos**: una sección por módulo, más la landing page de escritorio (1440) y una sección de modales y diálogos mostrados sobre su pantalla.
4. **Archivo**: versiones descartadas.

Inspecciona el archivo de referencia antes de crear las páginas. La página `Flujos - respaldo` de la referencia no se replica.

## Pantallas

Web, en escritorio 1440 y móvil 390. Textos en español.

| Sección | Contenido | Certeza |
|---|---|---|
| Landing | Qué es Nexo y entrada al creador | Propuesta |
| Inicio | Lista de proyectos y estado vacío | Propuesta |
| Creador de prompts | Nuevo proyecto, espacio de trabajo, historial de versiones, análisis de siete secciones, borrador guiado y vista previa | Basado en specs (SPEC-PROMPT-002, AI-001, PROMPT-003) |
| Creador de Skills | Flujo guiado y validación de `SKILL.md` | Propuesta (SPEC-SKILL-001) |
| Creador de informes | Entrada, decisiones y vista previa | Propuesta (SPEC-REPORT-001) |
| Cuenta y ajustes | Acceso y conexión de proveedor de IA | Propuesta (ADR-003 y 006 sin decidir) |

Para cada flujo diseña los estados: vacío, carga, éxito, error recuperable, deshabilitado y análisis desactualizado donde aplique. Marca en el lienzo con la etiqueta `Propuesta` todo lo que no esté en una spec aprobada. No diseñes Balance financiero ni Repaso.

## Calidad exigida

- Variables y estilos de Figma para color, tipografía, espaciado y radio. Sin valores sueltos.
- Componentes reutilizables con variantes y auto layout. Las pantallas usan instancias.
- Contraste WCAG AA, zona táctil mínima de 44 px y foco visible.
- Datos de ejemplo ficticios, sin datos reales ni secretos.
- Revisa cada sección con captura antes de darla por terminada: sin texto cortado ni elementos superpuestos.

## Orden y puntos de parada

1. Principios de UI y páginas vacías.
2. Design System.
3. Creador de prompts (escritorio y móvil). **Detente aquí** y pide la revisión de Andrés.
4. Con sus correcciones: resto de módulos, landing y modales.

## Reporte final de cada entrega

Páginas y secciones creadas, principios de la materia aplicados y dónde, lo marcado como `Propuesta`, y dudas para Andrés.
