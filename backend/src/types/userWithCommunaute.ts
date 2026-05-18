import { Prisma, type User } from "@prisma/client";

/**
 * Modèle `User` avec périmètre secrétaire communauté.
 * Intersection pour éviter TS 2339 lorsque le client Prisma de l’IDE n’est pas à jour.
 */
export type UserWithCommunauteFields = User & {
  communauteZone: string | null;
  parentUserId: number | null;
};

export type UserMePayload = Prisma.UserGetPayload<{ include: { fidele: true } }> & {
  communauteZone: string | null;
  parentUserId: number | null;
};
