import { Prisma, Role } from "@prisma/client";

/** Profil minimal pour appliquer le périmètre communauté (secrétaire de zone). */
export type CommunauteAuth = {
  role: Role;
  communauteZone?: string | null;
};

export function fideleWhereCommunaute(auth: CommunauteAuth): Prisma.FideleWhereInput {
  if (
    auth.role === Role.SECRETAIRE &&
    auth.communauteZone &&
    auth.communauteZone.trim().length > 0
  ) {
    return { zone: auth.communauteZone.trim() };
  }
  return {};
}

export function mergeFideleWhere(
  base: Prisma.FideleWhereInput,
  auth: CommunauteAuth
): Prisma.FideleWhereInput {
  const scope = fideleWhereCommunaute(auth);
  if (Object.keys(scope).length === 0) return base;
  const keys = Object.keys(base);
  if (keys.length === 0) return scope;
  return { AND: [base, scope] };
}

export function presenceWhereFideleCommunaute(
  auth: CommunauteAuth
): Prisma.PresenceWhereInput {
  const scope = fideleWhereCommunaute(auth);
  if (Object.keys(scope).length === 0) return {};
  return { fidele: scope };
}
