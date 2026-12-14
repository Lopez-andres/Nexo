# ADR-006: Conexiones de proveedor por usuario

**Estado:** propuesta — borrador sin decisión
**Fecha:** 2026-12-14
**Decisores:** Andrés (producto/alcance), Claude (arquitectura); pendiente

## Contexto

`SPEC-AI-001` usa una API key de servidor y un modelo configurable por entorno. El producto contempla que el usuario conecte sus proveedores, pero aún no define dónde se almacenan credenciales, quién puede usarlas, ni cómo se revocan. La fundación ya contiene un contrato conceptual `ProviderConnection`, pero no una implementación ni un esquema aprobado. El estado local actual no tiene autenticación real.

## Requisitos afectados

- `SPEC-AI-001`: proveedor activo, configuración segura, errores y privacidad.
- `SPEC-PROMPT-005`: reescrituras y variantes.
- `SPEC-EVAL-001`: proveedor/modelo reproducibles por ejecución.
- `SPEC-FOUNDATION-001`: `ProviderConnection` y referencia a secreto.
- Autenticación/autorización y despliegue deben definirse antes de datos multiusuario.

## Opciones consideradas (sin decisión)

| Opción | Complejidad | Coste | Mantenimiento | Riesgo |
|---|---|---|---|---|
| A. Variables de entorno por despliegue | Baja | Bajo; la cuenta paga el proveedor | Bajo | No admite claves por usuario; una credencial del servidor sirve a todos los usuarios de esa instancia. |
| B. Claves cifradas en la base de datos | Media/alta | Base y clave maestra/KMS | Alto; rotación, cifrado y recuperación | Una filtración de DB junto con clave de descifrado expone varias credenciales; exige envelope encryption y control de acceso. |
| C. Referencias a un secret manager administrado | Alta | Servicio y operaciones de secretos | Medio/alto; integración, políticas y rotación | Dependencia de plataforma; configuración IAM errónea puede ampliar acceso. |
| D. BYOK solo en memoria/sesión del navegador | Media | Menor coste de almacenamiento | Medio; sesiones, expiración y proveedor cliente | La clave queda expuesta al runtime del cliente o a XSS; no se recomienda sin análisis de seguridad específico. |
| E. Proxies por usuario con OAuth/token administrado por proveedor | Alta y específica | Variable | Alto; flujos OAuth y soporte por proveedor | No todos los proveedores ofrecen OAuth para este uso; permisos y revocación varían. |

## Trade-offs

- A simplifica despliegue y se ajusta al primer prototipo, pero no satisface conexiones por usuario.
- B mantiene control dentro de Nexo, pero eleva el impacto de una brecha y carga operativa.
- C reduce el almacenamiento directo de secretos en Nexo, a cambio de acoplamiento a infraestructura y políticas IAM.
- D evita persistir claves, pero aumenta exposición en el navegador y no es equivalente a una integración exclusivamente de servidor.
- E puede ofrecer una experiencia más segura cuando esté disponible, pero no es una capacidad universal.

## Preguntas pendientes

1. ¿El usuario aporta y paga su propia API key, o Nexo comparte una cuenta de servicio?
2. ¿Se admite una clave por usuario, proyecto o proveedor?
3. ¿Qué proveedores y mecanismos de autenticación deben soportarse primero?
4. ¿Se aceptan costos operativos de un secret manager, o se exige autohospedaje?
5. ¿Qué política de rotación, prueba, revocación, retención y auditoría se exige?
6. ¿La conexión se habilita solo después de autenticación y autorización multiusuario?

## Acción pendiente

No migrar `ProviderConnection` ni almacenar credenciales hasta que Andrés elija modelo de responsabilidad/costo y Claude apruebe la arquitectura de secreto, autorización y rotación. Después crear especificación de implementación y amenaza/revisión de seguridad.
