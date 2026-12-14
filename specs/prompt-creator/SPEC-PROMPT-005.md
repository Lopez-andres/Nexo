# SPEC-PROMPT-005: Diagnóstico, técnicas, variantes y ajuste libre

**Estado:** propuesta
**Prioridad:** alta
**Versión:** 0.1
**Última actualización:** 2026-12-14

## Relación con otras especificaciones

- Se apoya en `SPEC-PROMPT-002` para versiones y guardado.
- Se apoya en `SPEC-AI-001` para analizar la versión activa y sus reglas de privacidad.
- Continúa el borrador determinista de `SPEC-PROMPT-003` y la exportación de `SPEC-PROMPT-004`.
- Prepara casos de evaluación de `SPEC-EVAL-001`.

## Problema

El workspace conserva un prompt y permite estructurarlo, pero no tiene un flujo aprobado para diagnosticarlo, aplicar recomendaciones, explorar variantes o solicitar un ajuste puntual.

## Objetivo

Permitir que el usuario mejore una versión guardada con ayuda explícita del proveedor, compare propuestas antes de guardarlas y mantenga intacto el historial.

## Evidencia y decisiones aún no aprobadas

La auditoría estática del artefacto recuperado comprobó diagnóstico con hallazgos por nivel, hasta cuatro técnicas recomendadas, hasta cinco variantes y una instrucción de ajuste libre. El artefacto generaba versiones nuevas. La lista concreta de técnicas, las categorías de severidad y el contrato de combinación no están aprobados para Nexo. “Piensa paso a paso” queda excluido por D-PR-004.

## Alcance propuesto

- Ejecutar las acciones solo cuando el usuario las solicita y con la versión activa guardada.
- Mostrar un diagnóstico con hallazgos clasificados, evidencia del texto y sugerencias concretas; sin puntaje total.
- Mostrar hasta cuatro técnicas recomendadas con nombre, propósito y cambio propuesto.
- Permitir aplicar una o más técnicas seleccionadas y recibir un borrador revisable.
- Generar entre dos y cinco variantes etiquetadas por enfoque; el usuario elige cuál revisar.
- Permitir un ajuste libre escrito por el usuario y una propuesta revisable.
- Mostrar diferencias o vista previa antes de persistir una propuesta.
- Guardar solo tras confirmación, como una versión nueva, preservando todas las anteriores.
- Mostrar errores recuperables y conservar decisiones y texto local ante fallos.
- Mantener criterios observables y no solicitar razonamiento privado.

## Fuera de alcance propuesto

- Evaluación automática, puntuación comparativa o ejecución con casos (SPEC-EVAL-001).
- Modificar o eliminar versiones existentes.
- Aplicar cambios automáticamente sin confirmación.
- Ejecución de herramientas, código producido por el modelo o conexión de proveedores por usuario (ADR-006 pendiente).
- Crear marcadores `[DATO: …]`; su detección y salida incompleta se rigen por `SPEC-PROMPT-004`.

## Actores

- Usuario propietario del proyecto.
- Aplicación Nexo.
- Proveedor configurado, llamado únicamente después de una acción explícita.

## Flujo propuesto

1. El usuario abre una versión activa y selecciona Diagnosticar, Recomendar técnicas, Generar variantes o Ajuste libre.
2. Nexo envía al proveedor la versión activa y los parámetros de la acción seleccionada.
3. Nexo valida la respuesta contra el contrato de salida de esa acción.
4. El usuario revisa el diagnóstico o selecciona una propuesta y ve su comparación con la versión de origen.
5. El usuario confirma o descarta. Confirmar crea una nueva versión; descartar no modifica el proyecto.
6. Si la versión activa cambió durante el proceso, Nexo rechaza el guardado obsoleto y ofrece recargar.

## Contratos de salida propuestos

- **Hallazgo:** `severity` (`high`, `medium`, `low`), `evidence` (fragmento literal de la entrada o sección identificada), `issue` y `suggestion`.
- **Técnica:** `id`, `name`, `purpose`, `instruction`; hasta cuatro recomendaciones asociadas al texto de origen.
- **Variante:** `id`, `approach`, `content`; de dos a cinco opciones, cada una derivada del mismo texto de origen.
- **Ajuste:** `content` y un resumen breve del cambio; sin cadena de pensamiento.

Estos contratos son propuestas y se deben validar con Claude antes de construir.

## Reglas de negocio propuestas

- Todas las propuestas se basan en una versión guardada concreta e identificable.
- Los cambios no guardados del editor no se envían al proveedor.
- Cada acción y su salida quedan ligadas a la versión de origen para detectar resultados obsoletos.
- Solo una confirmación explícita guarda contenido y lo establece como activo.
- Las técnicas no se combinan en orden implícito: el orden aplicado debe ser visible y repetible.
- Un fallo de proveedor, validación o persistencia no crea una versión parcial.
- Las instrucciones generadas piden objetivos, supuestos y criterios comprobables; no piden razonamiento privado.
- Los logs no registran el prompt, la respuesta ni la API key.

## Criterios de aceptación propuestos

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-PROMPT-501 | hay una versión activa guardada | el usuario solicita un diagnóstico | recibe hallazgos estructurados con severidad, evidencia y sugerencia, sin que se cree una versión |
| NEXO-PROMPT-502 | se solicita recomendar técnicas | el proveedor responde | aparecen como máximo cuatro recomendaciones validadas vinculadas a la versión de origen |
| NEXO-PROMPT-503 | se elige una o más técnicas | se solicita aplicarlas | aparece una propuesta revisable y se ve el orden de aplicación |
| NEXO-PROMPT-504 | el usuario solicita variantes | la generación termina | aparecen entre dos y cinco variantes con enfoques distintos y texto completo |
| NEXO-PROMPT-505 | se muestran variantes | el usuario elige una | se abre una vista previa de esa variante sin guardarla automáticamente |
| NEXO-PROMPT-506 | el usuario escribe un ajuste libre | la generación termina | la propuesta responde al ajuste y puede revisarse antes de guardarse |
| NEXO-PROMPT-507 | existe cualquier propuesta revisada | el usuario la confirma | se crea una versión nueva ligada a la operación; la versión de origen sigue intacta |
| NEXO-PROMPT-508 | el usuario descarta la propuesta | la descarta | no cambia la versión activa ni el historial |
| NEXO-PROMPT-509 | el proveedor falla o devuelve un contrato inválido | termina la acción | se informa el fallo, no se guarda una propuesta y el texto de origen sigue disponible |
| NEXO-PROMPT-510 | la versión activa cambió durante la operación | el usuario intenta guardar la propuesta | se rechaza el guardado obsoleto y se explica cómo revisar la versión actual |
| NEXO-PROMPT-511 | se inspeccionan solicitud, logs y dependencias | se ejecutan estas acciones | se requiere una acción explícita, no se solicita razonamiento privado ni se registra contenido o credenciales |

## Dependencias

- Puerto de proveedor y configuración segura de `SPEC-AI-001`.
- Escritura condicional de versiones de `SPEC-PROMPT-002`.
- Decisiones sobre trazabilidad, persistencia y fuente de versión.
- ADR-006 antes de admitir claves por usuario.

## Preguntas para Andrés

1. ¿Mantener los límites del artefacto (cuatro técnicas y hasta cinco variantes) como valores iniciales?
2. ¿Las técnicas se aplican en serie y guardan una única versión, o cada técnica crea su propia versión?
3. ¿El diagnóstico debe usar solo severidades y evidencia o también un puntaje numérico?
4. ¿Se deben conservar los diagnósticos y propuestas descartadas junto al proyecto?

## Notas de implementación

No construir hasta responder las preguntas de producto y aprobar un plan técnico que defina contratos del proveedor, `PromptVersionSource`, persistencia e idempotencia.
