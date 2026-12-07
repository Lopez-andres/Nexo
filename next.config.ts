import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // `next dev` añade por defecto un bloque propio a AGENTS.md. Ese archivo es
  // un documento de gobierno del proyecto (lo mantiene el líder técnico), por
  // lo que se desactiva la escritura automática.
  agentRules: false,
  // En desarrollo, Next.js registra cada server action con sus argumentos, lo
  // que imprimiría prompts completos (SPEC-AI-001: no registrar prompts).
  logging: { serverFunctions: false },
};

export default nextConfig;
