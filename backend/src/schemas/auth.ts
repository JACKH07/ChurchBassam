import { z } from "zod";
import { Role } from "@prisma/client";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.nativeEnum(Role).optional(),
  fideleId: z.number().int().positive().optional(),
  /** Département confié au compte RESPONSABLE (obligatoire pour ce rôle). */
  departementId: z.number().int().positive().optional(),
  /** Réservé aux comptes SECRETAIRE : filtre les données sur `Fidele.zone`. */
  communauteZone: z.string().min(1).max(191).optional().nullable(),
  /** Utilisateur principal (secrétaire général, pasteur…) lié à ce compte. */
  parentUserId: z.number().int().positive().optional().nullable(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});
