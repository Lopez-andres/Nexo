# Despliegue en AWS Amplify

[← Volver al README](../../README.md)

Para usar Nexo en tu equipo no necesitas desplegarlo.

AWS Amplify publica `main` en producción y las demás ramas en `preview`, cada una con su propia base de datos
([SPEC-DEPLOY-001](../../specs/deployment/SPEC-DEPLOY-001.md)). La configuración está en [`amplify.jsonc`](../../amplify.jsonc).

- Cada despliegue aplica `migrations/` antes de compilar. Un `DROP` borra los datos sin pedir confirmación.
- La conexión usa credenciales temporales: no hay `DATABASE_URL` ni contraseña que guardar.
- La Data API y el inicio de sesión del backend están cerrados; Nexo no los usa.
- En el plan gratuito, tras 7 días sin uso el backend se pausa. Se reanuda con
  `aws amplifygen3 backend resume --app nexo`.
- Para probar contra un backend de Amplify en tu equipo: `aws amplifygen3 local run` (necesita Docker).
