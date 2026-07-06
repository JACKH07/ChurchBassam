import { Prisma, Role } from "@prisma/client";
import {
  normalizeCommunauteZone,
  zoneValuesForOfficial,
  type CommunauteZone,
} from "../constants/communautes";

/** Profil minimal pour appliquer le périmètre communauté (secrétaire de zone). */
export type CommunauteAuth = {
  role: Role;
  communauteZone?: string | null;
};

/** Filtre Prisma pour une communauté officielle (toutes variantes de libellé). */
export function fideleWhereOfficialZone(
  official: CommunauteZone
): Prisma.FideleWhereInput {
  return { zone: { in: zoneValuesForOfficial(official) } };
}

/** Valeurs `zone` à utiliser dans une clause SQL `IN (...)` pour un compte secrétaire. */
export function zoneInValuesForAuth(auth: CommunauteAuth): string[] | null {
  if (
    auth.role === Role.SECRETAIRE &&
    auth.communauteZone &&
    auth.communauteZone.trim().length > 0
  ) {
    const official = normalizeCommunauteZone(auth.communauteZone);
    if (official) return zoneValuesForOfficial(official);
    return [auth.communauteZone.trim()];
  }
  return null;
}

export function fideleWhereCommunaute(auth: CommunauteAuth): Prisma.FideleWhereInput {
  const values = zoneInValuesForAuth(auth);
  if (values) return { zone: { in: values } };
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
