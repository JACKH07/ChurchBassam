import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET manquant");
  return secret;
}

export function signToken(payload: { userId: number; email: string; role: Role }) {
  const expires = process.env.JWT_EXPIRES_IN || "7d";
  return jwt.sign(payload, jwtSecret(), { expiresIn: expires as jwt.SignOptions["expiresIn"] });
}

const INSCRIPTION_PHOTO_PURPOSE = "inscription-photo";

/** Jeton court remis après une inscription publique : autorise l'envoi de la photo de CETTE fiche uniquement. */
export function signInscriptionPhotoToken(fideleId: number): string {
  return jwt.sign({ purpose: INSCRIPTION_PHOTO_PURPOSE, fideleId }, jwtSecret(), {
    expiresIn: "30m",
  });
}

/** Renvoie true si le jeton est valide et lié à ce fidèle. */
export function verifyInscriptionPhotoToken(token: string, fideleId: number): boolean {
  try {
    const decoded = jwt.verify(token, jwtSecret()) as { purpose?: string; fideleId?: number };
    return decoded.purpose === INSCRIPTION_PHOTO_PURPOSE && decoded.fideleId === fideleId;
  } catch {
    return false;
  }
}

/** DISABLE_AUTH n'est jamais honoré en production (NODE_ENV=production). */
export function isAuthDisabled(): boolean {
  const flag = process.env.DISABLE_AUTH === "1" || process.env.DISABLE_AUTH === "true";
  return flag && process.env.NODE_ENV !== "production";
}

/** Bloque le démarrage si DISABLE_AUTH est demandé en production. */
export function assertAuthConfigSafe(): void {
  const flag = process.env.DISABLE_AUTH === "1" || process.env.DISABLE_AUTH === "true";
  if (flag && process.env.NODE_ENV === "production") {
    throw new Error(
      "DISABLE_AUTH est activé alors que NODE_ENV=production : refus de démarrer. Mettez DISABLE_AUTH=0."
    );
  }
}
