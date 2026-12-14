# UI-001, ronda 4: UX y UI de escritorio

**Prioridad de Andrés:** escritorio (1440 px) y mejorar UX y UI. **Solo Figma: no toques código.** El objetivo es ver cómo quedará Nexo completo y pulirlo antes de programar. Reemplaza el orden de `UI-001-ronda-3.md`: móvil queda para después.

Conserva la estructura del artefacto (barra superior, franja de secciones, dos columnas) y la paleta. Es un pulido, no un rediseño. Apóyate en `docs/design/principios-ui.md` y, si existe, en `docs/design/artefacto/nexo.html`.

Antes de editar, copia los frames actuales a la página `Archivo` para comparar.

**Orden actualizado:** remates de la Parte 1 y embellecimiento de Prompts; después la Parte 3 (puntos 1 a 3, luego 4 a 10) y al final la Parte 2.

## Parte 1. Pulido (entregar y detenerse)

Jerarquía
1. Un solo botón primario por pantalla. En Trabajo: `Guardar y continuar`. `Copiar`, `Refinar` y `Anterior` pasan a secundarios.
2. La versión se muestra una sola vez, en el selector de la hoja. Quita `Versión activa · v1`.
3. La hoja del resultado es lo principal: `Copiar` en su cabecera junto al selector, texto de 14 px o más con interlineado 1,5 y separación igual entre secciones.
4. Une las acciones de la pregunta (guardar, omitir, anterior) en un solo pie de tarjeta, sin el hueco intermedio.

Claridad
5. Quita todas las etiquetas `Propuesta` de las pantallas (pestañas, desplegables, Skills). Reemplaza lo que digan las rondas anteriores sobre marcarlas.
6. Sección actual con el color del módulo; ámbar solo para `Falta`. El contador `3 de 7` va en neutro.
7. La franja de secciones es el único indicador de avance: quita la barra segmentada.
8. Desplegables cerrados con chevron a la derecha y 44 px de alto.

Detalles
9. Entrada: título, descripción y tarjetas alineados al mismo borde (hoy hay 8 px de desfase), 32 px entre descripción y tarjeta, sin espacio sobrante bajo los botones.
10. Historial: cada fila se ve clicable (chevron y estado hover).
11. Píldoras: icono, nombre y estado con la misma sangría.
12. SKILL.md: el frontmatter no se superpone con ningún título.
13. Entrada de Skills: el selector no tapa su etiqueta.
14. Skills: quita `Parámetros sugeridos`, `Variables` y `Ficha de registro`, salvo que el artefacto los muestre ahí.
15. Los frames `Trabajo` vuelven a sus secciones, junto a su `Entrada`.

Estados, en una fila aparte y solo con el componente que cambia
16. Hover, foco visible y deshabilitado de botones, opciones y píldoras.

## Remates de la Parte 1 (hacer antes de la Parte 2)

1. Hoja del resultado: cada texto queda más cerca de su encabezado que del siguiente. Hoy ocurre al revés en textos de una línea (`Formato` y todo `SKILL.md`).
2. `Refinar con este ajuste` tiene solo 4 px de margen inferior: deja 20 px como las demás tarjetas.
3. Desplegables cerrados: chevron a la derecha.
4. Pie de la pregunta: `Anterior`, `Omitir sección` y `Guardar y continuar` con la misma altura (44 px) y alineados.
5. Pestañas al ancho de la tarjeta; `Empezar de nuevo` sube a la línea del título del proyecto.
6. Skills: el fondo de las pestañas usa el tono azul del módulo, no el verde.
7. Ninguna etiqueta `Propuesta` en ninguna página, tampoco en `Pendiente · Móvil`.

## Embellecimiento de Prompts (junto con los remates; detenerse al terminar)

Aprobado por Andrés. Hoy se ve plano: mucho blanco y cajas iguales. Misma estructura y paleta.

Entrada
1. Título centrado sobre un fondo suave del verde de Nexo.
2. El cuadro del prompt como protagonista: más grande, sombra ligera y contador de palabras.
3. Historial como tarjetas con avance (`N de 7`) y número de versiones.

Trabajo
4. Franja más calmada: solo la sección actual lleva fondo; `Falta` es un punto ámbar, sin relleno.
5. Resultado como documento: hoja con sombra, letra cómoda de leer y la sección actual resaltada.
6. Opciones con etiqueta `Recomendada` y una línea que explique por qué, como en el artefacto.
7. Los tres desplegables agrupados en un solo bloque.

Además
8. Tema oscuro: frames de Entrada y Trabajo de Prompts.
9. Estado `Analizando`, con animación sugerida y botón `Detener`.

El contraste cumple WCAG AA en ambos temas.

## Parte 2. Funciones ya construidas (después de aprobar la Parte 1)

La Fase B de `UI-001-ronda-3.md`, solo en escritorio.

## Parte 3. Funciones nuevas (después de los remates)

Un frame por pantalla, con datos de ejemplo realistas. Entrega 1 a 3, detente, y luego 4 a 10.

1. **Pestañas de trabajo:** `Técnicas` (cada una crea una versión nueva, con criterios de calidad observables en vez de "piensa paso a paso"), `Diagnóstico` (hallazgos con severidad alta o media y cómo resolverlos) y `Variantes` (comparar y usar una).
2. **Datos pendientes:** marcadores `[DATO: …]` resaltados en la hoja, formulario para completarlos y aviso al copiar si faltan.
3. **Skills:** validación del `SKILL.md`, variantes de la descripción, técnicas (ejemplos, checklist, validación, plantilla, divulgación progresiva, scripts), descargar y dónde guardarla.
4. **Pruebas del prompt:** casos de prueba guardados y comparación de dos versiones lado a lado.
5. **Convertir en skill:** desde un prompt ya probado.
6. **Mis proyectos:** proyectos, versiones, importar y exportar.
7. **Cuenta y ajustes:** inicio de sesión, conexión del proveedor de IA elegido y recuperación entre dispositivos. No decidas método de acceso ni proveedor: deja el diseño genérico.

8. **Qué cambió:** diferencias resaltadas entre una versión y la anterior.
9. **De dónde salió:** al tocar una frase del resultado, muestra la respuesta que la produjo.
10. **Plantillas de inicio:** en Entrada, empezar desde un tipo de tarea.

## Antes de programar

Estas pantallas son diseño, no autorizan construir. Las de la Parte 3 necesitan spec aprobada (y la 7, además, `ADR-003` y `ADR-006`).

## Reporte

Qué cambiaste, qué no pudiste, dudas y si tenías el HTML. Detente y espera la revisión de Andrés.
