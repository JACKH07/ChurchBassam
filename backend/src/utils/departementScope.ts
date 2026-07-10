import { Prisma, Role } from "@prisma/client";
import { prisma } from "../prisma";
import type { AuthPayload } from "../middlewares/authenticate";

/** Départements dont l’utilisateur est le responsable (via sa fiche fidèle). */
export async function departementIdsForResponsable(
  userId: number
): Promise<number[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      fidele: {
        select: {
          departementsResponsable: { select: { id: true } },
        },
      },
    },
  });
  if (!user || user.role !== Role.RESPONSABLE || !user.fidele) return [];
  return user.fidele.departementsResponsable.map((d) => d.id);
}

export async function assertResponsableOwnsDepartement(
  auth: AuthPayload,
  departementId: number
): Promise<boolean> {
  if (auth.role !== Role.RESPONSABLE) return true;
  const ids = await departementIdsForResponsable(auth.userId);
  return ids.includes(departementId);
}

/** Filtre fidèles : membres des départements dont l’auth est responsable. */
export function fideleWhereDepartements(
  departementIds: number[]
): Prisma.FideleWhereInput {
  if (departementIds.length === 0) {
    return { id: -1 };
  }
  return {
    OR: [
      { departements: { some: { departementId: { in: departementIds } } } },
      { departementsResponsable: { some: { id: { in: departementIds } } } },
    ],
  };
}

export async function mergeFideleWhereWithDepartement(
  base: Prisma.FideleWhereInput,
  auth: AuthPayload
): Promise<Prisma.FideleWhereInput> {
  if (auth.role !== Role.RESPONSABLE) return base;
  const ids = await departementIdsForResponsable(auth.userId);
  const scope = fideleWhereDepartements(ids);
  const keys = Object.keys(base);
  if (keys.length === 0) return scope;
  return { AND: [base, scope] };
}

export async function fideleInResponsableScope(
  auth: AuthPayload,
  fideleId: number
): Promise<boolean> {
  if (auth.role !== Role.RESPONSABLE) return true;
  const ids = await departementIdsForResponsable(auth.userId);
  if (ids.length === 0) return false;
  const found = await prisma.fidele.findFirst({
    where: {
      id: fideleId,
      ...fideleWhereDepartements(ids),
    },
    select: { id: true },
  });
  return Boolean(found);
}
