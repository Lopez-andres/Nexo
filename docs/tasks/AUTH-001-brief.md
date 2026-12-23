# Plan técnico y tareas: SPEC-AUTH-001

**Estado:** construido; pendiente la revisión de Andrés
**Rama:** `feat/login`, desde `feat/guided-skills-and-final-prompt`

| Tarea | Criterios | Evidencia |
|---|---|---|
| T1. Configuración del acceso, cerrada por defecto | AUTH-001 a 003 | `tests/unit/config/auth-env.test.ts` |
| T2. Tablas de sesión y migración aditiva | AUTH-009 | `tests/integration/migrations.test.ts` |
| T3. Entrada y salida con Better Auth, sin tokens guardados | AUTH-003, 004, 005, 008, 009, 010 | `tests/integration/google-auth.test.ts` con Google simulado |
| T4. Prompts separados por cuenta | AUTH-007 | `tests/unit/application/owned-prompt-projects.test.ts`, Playwright |
| T5. Control de acceso en páginas, acciones y ruta de IA | AUTH-002, 006 | `tests/unit/architecture/access.test.ts`, `tests/unit/app/ai-request.test.ts` |
| T6. Pantalla de entrada, cuenta en la barra y avisos | AUTH-008, 010, 011 | `tests/e2e/login.spec.ts` |
| T7. Documentación y evidencia | todos | README, ADR-003, `docs/audit/login-validation.md` |

## Reglas

- Ninguna prueba visita Google ni usa cuentas reales.
- La migración no se aplica a la base personal sin avisar a Andrés.
- El secreto de Google lo escribe Andrés; no pasa por el chat ni por el repositorio.
