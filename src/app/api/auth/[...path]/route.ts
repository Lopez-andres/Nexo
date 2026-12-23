import { handleAuthRequest } from "@/infrastructure/composition";

import { isAuthRoute } from "./auth-routes";

const notFound = () => new Response(null, { status: 404 });

async function handle(request: Request): Promise<Response> {
  if (!isAuthRoute(request.method, new URL(request.url).pathname)) return notFound();
  try { return await handleAuthRequest(request); }
  catch (error) {
    console.error(`[auth] petición fallida (${error instanceof Error ? error.name : "unknown"}).`);
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export { handle as GET, handle as POST };
