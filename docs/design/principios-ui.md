# Principios de interfaz de Nexo

El contrato funcional del creador está en SPEC-PROMPT-002, SPEC-AI-001 y SPEC-PROMPT-003. Las fuentes de Diseño de Interfaces orientan las decisiones visuales, de contenido y de evaluación. Las comprobaciones de esta guía distinguen lo que se puede revisar en Figma de lo que requiere interacción en la aplicación.

## Reglas y comprobación

| Fuente y sección | Regla aplicada en Nexo | Cómo se comprueba |
|---|---|---|
| Accesibilidad y Lenguaje Inclusivo · «Reglas de Microcopy y Etiquetas», «Manejo de Errores» y «Checklist» | Usar etiquetas explícitas, texto de cuerpo sans-serif desde 16 px e instrucciones directas. Explicar el error y cómo corregirlo. Identificar estados por texto además del color. | Leer las etiquetas y los errores sin contexto. Inspeccionar tamaños, pares de color y estados de foco en Figma. Validar lectura de etiquetas y orden de foco durante la implementación. |
| DCU · «Las 4 Fases Iterativas» y «Supuestos vs. Evidencia» | Revisar las decisiones de diseño con participantes que creen prompts. Las etiquetas y la navegación son hipótesis de diseño. | Observar si pueden crear un proyecto, explicar qué versión se analiza y guardar una versión desde la vista previa sin ayuda. Registrar errores de navegación y tiempo por tarea. |
| Diseño de Apoyos Visuales · «La Regla 1-1-5», «Las 3 Palancas» y «Espacio Negativo» | Dar una acción principal a cada paso. Usar peso, posición y contraste para distinguir el editor de la referencia y el historial. | Identificar la siguiente acción en cada captura. Comprobar jerarquía y separación entre texto base, versión activa y análisis. |
| Forms y Estados · «Anti-patrones» y «Reglas para Componentes de Formulario» | Nombrar los campos, explicar el formato antes de escribir y ubicar el error junto al campo. Dar feedback de carga, éxito y recuperación. | Inspeccionar creación vacía, validación y guardado. Comprobar que se conservan el nombre, el texto o las decisiones tras un error, según la operación. |
| Informes IEEE · «El Vistazo y Calidad de Figuras» y «Sistema de Citación IEEE» | En un informe formal de evaluación, numerar las figuras, describir qué demuestran y citarlas junto al hallazgo. | Verificar que una figura de aceptación tenga leyenda y una referencia en el texto. Los estilos de artículo se reservan para documentación técnica. |
| Instrucciones y Tutoriales · «Momento de Valor» y «Patrones Recomendados y Redacción» | Ofrecer instrucciones junto a la acción. El estado sin análisis invita a analizar e indica el envío a Anthropic en ese momento. | El primer paso útil es accesible desde la pantalla inicial. El aviso del proveedor está junto a la acción y la ayuda del borrador aparece donde se necesita. |
| Jerarquía y Validación · «Microcopias, CTAs y Jerarquía Visual» y «Cómo Validar Microcopy» | Indicar la acción y su resultado con verbos concretos. Distinguir «Generar borrador» de «Guardar como nueva versión». | Pedir a participantes que expliquen qué esperan de cada botón antes de usarlo. Registrar comprensión, confianza y expectativa. |
| Storytelling · «Estructura de Tres Actos» y «4 Preguntas de Control» | Orientar al inicio, guiar durante el análisis y las decisiones, y cerrar identificando la nueva versión activa. | Recorrer crear → editar → analizar → decidir → previsualizar → guardar. En cada paso se identifica de dónde viene el contenido y qué puede hacerse después. |
| Usabilidad y Diseño Responsivo · «Microcopy Adaptativo», «Invisibilidad Progresiva» y «Checklist» | Convertir columnas en bloques apilados. Mantener visibles el estado, la acción y las advertencias que condicionan el guardado. Acortar copy auxiliar conservando hecho y acción. | Revisar los frames de 1440 y 390 px. Probar el contenido prioritario a 320 px como comprobación adicional del diseño, y validar la reorganización real durante la implementación. |
| Visualizaciones y Referencias · «Figura Decorativa vs. Figura Argumentativa» y «Accesibilidad en Visualizaciones» | Usar estados y versiones con etiquetas directas. Incluir una imagen solo si aporta información necesaria. | Poder interpretar las siete filas del análisis sin depender del color. Documentar una alternativa textual si durante fases posteriores se incorpora una figura informativa. |
| Voz y Tono · «Voz vs. Tono» y «Cómo Crear una Guía de Estilo Verbal» | Voz clara, precisa y respetuosa. En éxito confirmar el resultado. En error explicar qué se conserva y cómo reintentar. | Comparar los mensajes de creación, guardado y error en las dos anchuras. Mantener el mismo término para versión, análisis y borrador. |

## Criterios visuales del brief

- Escritorio de 1440 px y móvil de 390 px, con márgenes base de 64 px y 16 px, respectivamente.
- Objetivos interactivos de 44 × 44 px como mínimo por requisito del brief.
- WCAG AA en los pares de texto aplicables: 4,5:1 para texto normal, 3:1 para texto grande y 3:1 para límites y estados esenciales de controles. Se diseña foco visible. El recorrido por teclado y los anuncios quedan para la verificación en la aplicación. [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
- Nombre del proyecto y prompt base obligatorios. Los errores de guardado conservan lo escrito. El historial mantiene el orden ascendente y el indicador de versión activa.
- El análisis tiene siete secciones en orden fijo. Un análisis anterior queda visible como desactualizado y bloquea la generación. Mostrar de forma explícita la versión analizada y la activa.
- El borrador requiere resolver todas las decisiones e incluir al menos una sección. Permite dar una respuesta propia o usar opciones múltiples, respeta los límites publicados y separa previsualizar de guardar. Guardar crea una versión y conserva la anterior.

## Precedencia y decisiones de diseño

No se identificó un conflicto funcional entre las guías de la materia y los tres contratos. La recomendación de mostrar ejemplos se aplica a la ayuda y a los datos ficticios del diseño. El borrador solo contiene texto detectado y decisiones de la persona, como exige SPEC-PROMPT-003. La nota de Obsidian «Nexo (antes “Afinador”)» enumera seis secciones históricas. D-PR-007 y las specs vigentes fijan siete, con Ejemplos al final.

La identidad visual, la navegación por vistas del workspace y el patrón responsivo son propuestas de presentación. Se documentan en el lienzo para revisión de Andrés. Las especificaciones definen las operaciones, el orden y las restricciones.
