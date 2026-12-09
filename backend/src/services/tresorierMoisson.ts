import * as bcrypt from "bcryptjs";
import type { PrismaClient } from "@prisma/client";
export const TRESORIER_MOISSON_EMAIL_DEFAULT = "tresorier-moisson@churchbassam.com";


/**
 * Crée ou met à jour le compte Trésorier de l'Espace Moisson (rôle TRESORIER).
 * Ne fait rien si TRESORIER_MOISSON_PASSWORD n'est pas défini, pour ne pas
 * réécrire le mot de passe à chaque démarrage du conteneur.
 */
export async function ensureTresorierMoisson(prisma: PrismaClient): Promise<string | null> {
  const password = process.env.TRESORIER_MOISSON_PASSWORD;
  if (!password) return null;

  const email = (process.env.TRESORIER_MOISSON_EMAIL || TRESORIER_MOISSON_EMAIL_DEFAULT).trim();
  const hash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    create: { email, password: hash, role: "TRESORIER", isActive: true },
    update: { password: hash, role: "TRESORIER", isActive: true },
  });

  return email;
}
