import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../prisma";
import { signToken } from "../utils/authTokens";
import { Role } from "@prisma/client";

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as { email: string; password: string };
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    return res.status(401).json({ message: "Identifiants invalides" });
  }
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) {
    return res.status(401).json({ message: "Identifiants invalides" });
  }
  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });
  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
  });
}

export async function register(req: Request, res: Response) {
  const { email, password, role, fideleId } = req.body as {
    email: string;
    password: string;
    role?: Role;
    fideleId?: number;
  };
  const requester = req.auth!;
  if (requester.role !== Role.SUPER_ADMIN) {
    return res.status(403).json({ message: "Permission refusée" });
  }
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return res.status(409).json({ message: "Email déjà utilisé" });
  }
  const hash = await bcrypt.hash(password, 10);
  const newRole = role ?? Role.MEMBRE;
  const user = await prisma.user.create({
    data: {
      email,
      password: hash,
      role: newRole,
      ...(fideleId
        ? {
            fidele: { connect: { id: fideleId } },
          }
        : {}),
    },
  });
  return res.status(201).json({
    id: user.id,
    email: user.email,
    role: user.role,
  });
}

export async function me(req: Request, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.auth!.userId },
    include: { fidele: true },
  });
  if (!user) {
    return res.status(404).json({ message: "Utilisateur introuvable" });
  }
  return res.json({
    id: user.id,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    fidele: user.fidele,
  });
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };
  const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
  if (!user) {
    return res.status(404).json({ message: "Utilisateur introuvable" });
  }
  const ok = await bcrypt.compare(currentPassword, user.password);
  if (!ok) {
    return res.status(400).json({ message: "Mot de passe actuel incorrect" });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hash },
  });
  return res.json({ message: "Mot de passe mis à jour" });
}

export function logout(_req: Request, res: Response) {
  return res.json({ message: "Déconnexion côté client : supprimez le token" });
}
