import type { CurrentOwnerProvider } from "@/domain/ports/current-owner";
import type { UserId } from "@/domain/user";
import type { PrismaClient } from "@/generated/prisma/client";

// Dominio reservado `.invalid` (RFC 2606): nunca corresponde a un correo real.
export const LOCAL_WORKSPACE_EMAIL = "espacio-local@nexo.invalid";

/**
 * Propietario del modo local (`AUTH_MODE=local`): un único usuario, creado al
 * primer uso, para quien usa Nexo en su equipo sin iniciar sesión.
 */
export class LocalWorkspaceOwnerProvider implements CurrentOwnerProvider {
  constructor(private readonly prisma: PrismaClient) {}

  async getCurrentOwnerId(): Promise<UserId> {
    const where = { email: LOCAL_WORKSPACE_EMAIL };
    const existing = await this.prisma.user.findUnique({ where, select: { id: true } });
    if (existing) return existing.id;

    // `skipDuplicates` genera INSERT ... ON CONFLICT DO NOTHING: si dos
    // peticiones crean el usuario a la vez, ninguna falla y solo queda una fila.
    await this.prisma.user.createMany({ data: [where], skipDuplicates: true });
    const created = await this.prisma.user.findUniqueOrThrow({ where, select: { id: true } });
    return created.id;
  }
}
