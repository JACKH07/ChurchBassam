import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma";

type UserRole =
  | "SUPER_ADMIN"
  | "PASTEUR"
  | "ANCIEN"
  | "SECRETAIRE"
  | "TRESORIER"
  | "RESPONSABLE"
  | "MEMBRE";

export interface AuthPayload {
  userId: number;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (process.env.DISABLE_AUTH === "1" || process.env.DISABLE_AUTH === "true") {
    try {
      const admin = await prisma.user.findFirst({
        where: { role: "SUPER_ADMIN", isActive: true },
        orderBy: { id: "asc" },
      });
      if (!admin) {
        return res.status(503).json({
          message:
            "Mode sans connexion : créez un administrateur (npm run db:seed ou db:set-admin-password dans backend/).",
        });
      }
      req.auth = {
        userId: admin.id,
        email: admin.email,
        role: admin.role,
      };
      return next();
    } catch (e) {
      console.error(e);
      return res.status(503).json({ message: "Base de données inaccessible." });
    }
  }

  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ message: "Configuration JWT manquante" });
  }
  try {
    const decoded = jwt.verify(token, secret) as AuthPayload;
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Utilisateur invalide ou désactivé" });
    }
    req.auth = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    next();
  } catch {
    return res.status(401).json({ message: "Token invalide ou expiré" });
  }
}
