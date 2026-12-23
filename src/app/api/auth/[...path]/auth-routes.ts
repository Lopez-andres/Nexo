/** Lo único que Nexo necesita de Better Auth; el resto de sus rutas no existe aquí (NEXO-AUTH-005). */
const ROUTES = new Set(["POST /api/auth/sign-in/social", "GET /api/auth/callback/google", "POST /api/auth/sign-out"]);

export const isAuthRoute = (method: string, pathname: string): boolean => ROUTES.has(`${method} ${pathname}`);
