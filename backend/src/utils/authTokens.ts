import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";

export function signToken(payload: { userId: number; email: string; role: Role }) {
  const secret = process.env.JWT_SECRET;
  const expires = process.env.JWT_EXPIRES_IN || "7d";
  if (!secret) throw new Error("JWT_SECRET manquant");
  return jwt.sign(payload, secret, { expiresIn: expires as jwt.SignOptions["expiresIn"] });
}
