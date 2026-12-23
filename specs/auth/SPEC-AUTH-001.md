# SPEC-AUTH-001: Inicio de sesión con Google

**Estado:** construida por encargo de Andrés (2026-12-23: «desarrolla un login»); pendientes su revisión de esta especificación y una entrada real con sus credenciales de Google. Evidencia: `docs/audit/login-validation.md`
**Prioridad:** alta; bloquea cualquier despliegue público
**Versión:** 1.0
**Última actualización:** 2026-12-23

Decisión técnica: [ADR-003](../../docs/architecture/ADR-003-google-sign-in.md). Plan: `docs/tasks/AUTH-001-brief.md`.

## Problema

Nexo no distingue personas: quien abra la dirección ve todos los prompts y gasta llamadas a la IA. Por eso solo puede ejecutarse en el equipo de Andrés.

## Objetivo

Que cada persona autorizada entre con su cuenta de Google y encuentre solo sus prompts, sin complicar el uso local.

## Alcance

- Entrada con `Continuar con Google`, cierre de sesión y cuenta en la barra.
- Lista de correos autorizados.
- Prompts separados por cuenta, en pantallas, acciones y ruta de IA.
- Modo local sin cuenta, para el equipo donde se ejecuta.

## Fuera de alcance

- Contraseñas, otros proveedores, roles y pantalla de administración.
- Borrar la cuenta desde Nexo y límites de gasto de IA por persona.
- Pasar los prompts del espacio local a una cuenta de Google.
- Skills guardadas: siguen sin persistencia (SPEC-SKILL-001).

## Reglas

- `AUTH_MODE` decide el acceso: `local` o `google`. Sin valor, nadie entra.
- El modo local solo responde a `localhost`. En otro dominio muestra la entrada, sin datos.
- `AUTH_ALLOWED_EMAILS` es obligatoria en modo `google`; `*` admite cualquier cuenta y es una decisión explícita.
- La sesión dura siete días y se guarda en PostgreSQL. Cerrar la sesión o quitar un correo de la lista la invalida al momento.
- Un prompt ajeno se responde igual que uno inexistente.
- Después de entrar se vuelve a la pantalla que se pidió, solo si es de Nexo.

## Errores

| Situación | Qué ve la persona |
|---|---|
| Correo no autorizado o sin verificar | «Esa cuenta no tiene acceso a este Nexo…»; no se crea nada |
| Cancela en Google | Aviso y botón para reintentar |
| La entrada caducó o vino de otro navegador | «El inicio de sesión caducó…» |
| Falta configurar | «Todavía no está configurado»; la variable que falta solo aparece en el registro del servidor |
| La sesión termina mientras escribe | El texto sigue en pantalla, con un aviso para copiarlo y volver a entrar |
| Sale con cambios sin guardar | Nexo los guarda; si no puede, pide confirmar la salida |

## Persistencia y privacidad

- De Google se guardan nombre, correo e identificador. No se guardan tokens ni foto y no se piden permisos sobre Gmail, Drive ni contactos.
- La sesión no registra IP ni navegador. La IP se usa solo como clave temporal del contador de intentos de entrada.
- La cookie es `HttpOnly`, `SameSite=Lax` y, con https, `Secure`.
- Las credenciales viven en el entorno del servidor, nunca en el repositorio.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-AUTH-001 | Un servidor sin `AUTH_MODE` o mal configurado | Alguien abre Nexo | No entra nadie y el registro nombra la variable, sin su valor |
| NEXO-AUTH-002 | Modo local | Se abre desde el equipo o desde otro dominio | En el equipo funciona sin cuenta; en otro dominio no muestra datos |
| NEXO-AUTH-003 | Una lista de correos | Entra una cuenta que no está, no está verificada o fue retirada | No accede y no se crean usuario ni sesión |
| NEXO-AUTH-004 | Una cuenta autorizada | Pulsa `Continuar con Google` | Entra con `state` y PKCE, y vuelve a la pantalla de Nexo que había pedido |
| NEXO-AUTH-005 | La biblioteca de autenticación | Se llama a una ruta que Nexo no usa | Responde 404 |
| NEXO-AUTH-006 | Sin sesión | Se abre una pantalla o se llama a la IA | La pantalla lleva a la entrada; la IA responde 401 sin llamar al proveedor |
| NEXO-AUTH-007 | Dos cuentas | Una usa la dirección de un prompt de la otra | No puede leerlo, cambiarlo ni analizarlo |
| NEXO-AUTH-008 | Una sesión abierta | Se cierra o termina | Deja de valer en el servidor y no se pierde lo escrito sin avisar |
| NEXO-AUTH-009 | Una entrada correcta | Se revisa la base | No hay tokens, foto, IP ni navegador |
| NEXO-AUTH-010 | Un fallo al entrar | Se vuelve a la entrada | Se explica en español, sin códigos internos, y se puede reintentar |
| NEXO-AUTH-011 | 390, 768, 1280 y 1440 px, claro y oscuro | Se abren entrada, Prompts, estudio, cuenta y Skills | Sin desborde horizontal, con contraste AA y sin errores de consola |

## Preguntas abiertas

- ¿Los prompts del espacio local de Andrés deben pasar a su cuenta de Google?
- ¿Quiénes estarán en la lista de correos del primer despliegue?
- ¿Qué límite de uso de IA tendrá cada persona antes de abrir Nexo a otros?
