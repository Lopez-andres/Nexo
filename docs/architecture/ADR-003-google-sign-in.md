# ADR-003: Inicio de sesión con Google mediante Better Auth

**Estado:** Propuesta y construida; pendiente la aprobación de Andrés
**Fecha:** 2026-12-23
**Decisores:** Andrés (producto), Claude (arquitectura)

## Contexto

Nexo se ejecuta solo en un equipo porque no distingue personas. Para desplegarlo hacen falta identidad, sesiones y separación de datos. La base ya es PostgreSQL con Prisma 7 y cada prompt tiene propietario.

## Decisión

- **Proveedor:** Google, con credenciales OAuth creadas en Google Cloud Console. Nexo no guarda contraseñas.
- **Biblioteca:** [Better Auth](https://better-auth.com/docs/adapters/prisma) 1.7, dentro de Nexo, con sesiones en PostgreSQL. El equipo de Better Auth mantiene también Auth.js y [recomienda Better Auth para proyectos nuevos](https://better-auth.com/blog/authjs-joins-better-auth).
- **Acceso por lista de correos** y cerrado si falta configuración.
- **Propiedad en un solo lugar:** `OwnedPromptProjects` envuelve el repositorio. Los casos de uso no cambian y no pueden saltarse la comprobación.
- **Control en cada página, acción y ruta**, no en `proxy.ts`: no depende de que el alojamiento lo ejecute y es la comprobación junto al dato.
- **Lista cerrada de rutas** de la biblioteca: entrar, volver de Google y salir.

## Opciones consideradas

| Opción | Complejidad | Coste | Mantenimiento | Riesgo |
|---|---|---|---|---|
| **Better Auth + Google (elegida)** | Media | Sin coste de servicio | Actualizar una biblioteca | Su adaptador aún no admite Prisma 8 |
| Auth.js + Google | Media | Sin coste de servicio | En mantenimiento | Migrar más adelante |
| Amazon Cognito | Alta | Según usuarios activos | Consola aparte | Ata la identidad a AWS y la entrada usa otra pantalla |
| Correo y contraseña propios | Alta | Correo transaccional | El mayor | Nexo custodiaría contraseñas |
| OAuth escrito a mano | Media | Ninguno | Todo propio | Errores de seguridad propios |

## Consecuencias

- Cuatro tablas nuevas y cuatro columnas en `users`; la migración no toca filas existentes.
- Cada petición consulta la sesión en la base. A cambio, salir la invalida de verdad.
- Subir a Prisma 8 espera a que el adaptador lo admita.
- Detrás de un proxy que no transmita una IP fiable, el contador de entradas es común a todos; se revisará al desplegar.
- Quien no tenga cuenta de Google no puede entrar.

## Requisitos afectados

NEXO-AUTH-001 a 011. Sustituye el propietario provisional de SPEC-PROMPT-002, que queda como modo local.

## Acción pendiente

Andrés crea las credenciales en Google Cloud Console y las escribe en el entorno del servidor.
