import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma";
import { Prisma, type Role } from "@prisma/client";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import type { UserWithCommunauteFields } from "../types/userWithCommunaute";

function messageAuthPrismaCatch(e: unknown): string {
  if (e instanceof PrismaClientKnownRequestError && e.code === "P2022") {
    return (
      "Schéma BDD désynchronisé : une colonne attendue par l’application est absente (ex. User.communauteZone). " +
      "Depuis le dossier backend, exécutez : npx prisma db push — ou appliquez le script prisma/sql/add-user-communaute.sql sur la base MariaDB, puis redémarrez le backend."
    );
  }
  if (
    e instanceof PrismaClientKnownRequestError &&
    (e.code === "P1001" || e.code === "P1002" || e.code === "P1003" || e.code === "P1017")
  ) {
    return (
      "Base de données inaccessible. Démarrez MariaDB (depuis le dossier du projet : docker compose up -d db), " +
      "vérifiez que le port dans backend/.env (DATABASE_URL, ex. 3308) correspond à docker-compose, puis redémarrez le backend."
    );
  }
  return (
    "Base de données inaccessible. Démarrez MariaDB (depuis le dossier du projet : docker compose up -d db), " +
    "vérifiez que le port dans backend/.env (DATABASE_URL, ex. 3308) correspond à docker-compose, puis redémarrez le backend."
  );
}

export type UserRole =
  | "SUPER_ADMIN"
  | "PASTEUR"
  | "ANCIEN"
  | "SECRETAIRE"
  | "TRESORIER"
  | "RESPONSABLE"
  | "PCO"
  | "MEMBRE";

export interface AuthPayload {
  userId: number;
  email: string;
  role: Role;
  /** Si renseigné pour un SECRETAIRE, les données fidèles / présences sont limitées à cette zone. */
  communauteZone?: string | null;
  /** Compte principal (secrétaire général, pasteur, etc.). */
  parentUserId?: number | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

async function authFromBearer(
  req: Request,
  res: Response
): Promise<boolean> {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return false;

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    res.status(500).json({ message: "Configuration JWT manquante" });
    return true;
  }
  try {
    const decoded = jwt.verify(token, secret) as AuthPayload;
    const user = (await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        communauteZone: true,
        parentUserId: true,
      } as Prisma.UserSelect,
    })) as Pick<
      UserWithCommunauteFields,
      "id" | "email" | "role" | "isActive" | "communauteZone" | "parentUserId"
    > | null;
    if (!user || !user.isActive) {
      res.status(401).json({ message: "Utilisateur invalide ou désactivé" });
      return true;
    }
    req.auth = {
      userId: user.id,
      email: user.email,
      role: user.role,
      communauteZone: user.communauteZone,
      parentUserId: user.parentUserId,
    };
    return true;
  } catch {
    res.status(401).json({ message: "Token invalide ou expiré" });
    return true;
  }
}

async function authAsDefaultAdmin(
  req: Request,
  res: Response
): Promise<boolean> {
  try {
    let admin = (await prisma.user.findFirst({
      where: { role: "SUPER_ADMIN" },
      orderBy: { id: "asc" },
    })) as UserWithCommunauteFields | null;
    if (!admin) {
      admin = (await prisma.user.findFirst({
        where: { role: "PASTEUR" },
        orderBy: { id: "asc" },
      })) as UserWithCommunauteFields | null;
    }
    if (!admin) {
      res.status(503).json({
        message:
          "Mode sans connexion : créez un administrateur (npm run db:seed ou db:set-admin-password dans backend/).",
      });
      return true;
    }
    req.auth = {
      userId: admin.id,
      email: admin.email,
      role: admin.role,
      communauteZone: admin.communauteZone,
      parentUserId: admin.parentUserId,
    };
    return true;
  } catch (e) {
    console.error(e);
    res.status(503).json({ message: messageAuthPrismaCatch(e) });
    return true;
  }
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const disableAuth =
    process.env.DISABLE_AUTH === "1" || process.env.DISABLE_AUTH === "true";

  if (disableAuth) {
    const handled = await authFromBearer(req, res);
    if (handled) {
      if (req.auth) return next();
      return;
    }
    const defaulted = await authAsDefaultAdmin(req, res);
    if (defaulted) {
      if (req.auth) return next();
      return;
    }
    return;
  }

  const handled = await authFromBearer(req, res);
  if (!handled) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  if (!req.auth) return;
  next();
}
