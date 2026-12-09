import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "../prisma";
import { signToken } from "../utils/authTokens";
import { communauteZoneForStorage } from "../constants/communautes";
import { ROLES_REGISTER } from "../constants/permissions";

/** Rôles créables par le super admin depuis Paramètres (pas pasteur / super admin). */
const ROLES_ASSIGNABLE_BY_SUPER_ADMIN: Role[] = [
  Role.ANCIEN,
  Role.SECRETAIRE,
  Role.TRESORIER,
  Role.RESPONSABLE,
  Role.PCO,
  Role.MEMBRE,
];
import type { UserMePayload, UserWithCommunauteFields } from "../types/userWithCommunaute";

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as { email: string; password: string };
  const normalizedEmail = email.trim().toLowerCase();
  const user = (await prisma.user.findUnique({
    where: { email: normalizedEmail },
  })) as UserWithCommunauteFields | null;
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
      communauteZone: user.communauteZone,
      parentUserId: user.parentUserId,
    },
  });
}

export async function register(req: Request, res: Response) {
  const {
    email,
    password,
    role,
    fideleId,
    departementId,
    communauteZone,
    parentUserId,
  } = req.body as {
    email: string;
    password: string;
    role?: Role;
    fideleId?: number;
    departementId?: number;
    communauteZone?: string | null;
    parentUserId?: number | null;
  };
  const requester = req.auth!;
  if (!ROLES_REGISTER.includes(requester.role)) {
    return res.status(403).json({ message: "Permission refusée" });
  }
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return res.status(409).json({ message: "Email déjà utilisé" });
  }
  if (parentUserId != null) {
    const parent = await prisma.user.findUnique({ where: { id: parentUserId } });
    if (!parent) {
      return res.status(400).json({ message: "Compte principal (parentUserId) introuvable" });
    }
  }
  const newRole = role ?? Role.MEMBRE;
  if (!ROLES_ASSIGNABLE_BY_SUPER_ADMIN.includes(newRole)) {
    return res.status(400).json({
      message:
        "Ce rôle ne peut pas être créé ici. Les comptes pasteur et super administrateur se configurent via le seed ou les variables d'environnement.",
    });
  }

  if (newRole === Role.RESPONSABLE) {
    if (!fideleId || !departementId) {
      return res.status(400).json({
        message:
          "Pour un responsable de département, indiquez le fidèle (chef) et le département.",
      });
    }
    const [fidele, dept] = await Promise.all([
      prisma.fidele.findUnique({ where: { id: fideleId }, select: { id: true, userId: true } }),
      prisma.departement.findUnique({ where: { id: departementId }, select: { id: true } }),
    ]);
    if (!fidele) {
      return res.status(400).json({ message: "Fidèle introuvable" });
    }
    if (fidele.userId) {
      return res.status(400).json({
        message: "Ce fidèle a déjà un compte utilisateur lié.",
      });
    }
    if (!dept) {
      return res.status(400).json({ message: "Département introuvable" });
    }
  }

  const hash = await bcrypt.hash(password, 10);
  const zonePourSecretaire =
    newRole === Role.SECRETAIRE && communauteZone != null
      ? communauteZoneForStorage(String(communauteZone))
      : null;
  if (newRole === Role.SECRETAIRE && !zonePourSecretaire) {
    return res.status(400).json({
      message:
        "Indiquez une communauté valide : GRAND BASSAM, YAOU ou MODESTE.",
    });
  }
  const user = (await prisma.user.create({
    data: {
      email,
      password: hash,
      role: newRole,
      ...(zonePourSecretaire ? { communauteZone: zonePourSecretaire } : {}),
      ...(parentUserId != null ? { parentUser: { connect: { id: parentUserId } } } : {}),
      ...(fideleId
        ? {
            fidele: { connect: { id: fideleId } },
          }
        : {}),
    },
  })) as UserWithCommunauteFields;

  if (newRole === Role.RESPONSABLE && fideleId && departementId) {
    await prisma.departement.update({
      where: { id: departementId },
      data: { responsableId: fideleId },
    });
    await prisma.fideleOnDepartement.upsert({
      where: {
        fideleId_departementId: { fideleId, departementId },
      },
      create: {
        fideleId,
        departementId,
        role: "Responsable",
      },
      update: { role: "Responsable" },
    });
  }

  return res.status(201).json({
    id: user.id,
    email: user.email,
    role: user.role,
    communauteZone: user.communauteZone,
    parentUserId: user.parentUserId,
    fideleId: fideleId ?? null,
    departementId: newRole === Role.RESPONSABLE ? departementId ?? null : null,
  });
}

export async function me(req: Request, res: Response) {
  const user = (await prisma.user.findUnique({
    where: { id: req.auth!.userId },
    include: {
      fidele: {
        include: {
          departementsResponsable: {
            select: { id: true, nom: true, type: true },
          },
        },
      },
    },
  })) as
    | (UserMePayload & {
        fidele: (UserMePayload["fidele"] & {
          departementsResponsable: { id: number; nom: string; type: string }[];
        }) | null;
      })
    | null;
  if (!user) {
    return res.status(404).json({ message: "Utilisateur introuvable" });
  }
  return res.json({
    id: user.id,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    communauteZone: user.communauteZone,
    parentUserId: user.parentUserId,
    fidele: user.fidele
      ? {
          id: user.fidele.id,
          nomPrenoms: user.fidele.nomPrenoms,
          codeMembre: user.fidele.codeMembre,
        }
      : null,
    departementsResponsable: user.fidele?.departementsResponsable ?? [],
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
