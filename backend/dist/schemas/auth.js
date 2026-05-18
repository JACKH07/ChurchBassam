"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.changePasswordSchema = exports.registerSchema = exports.loginSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
exports.registerSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8),
    role: zod_1.z.nativeEnum(client_1.Role).optional(),
    fideleId: zod_1.z.number().int().positive().optional(),
    /** Réservé aux comptes SECRETAIRE : filtre les données sur `Fidele.zone`. */
    communauteZone: zod_1.z.string().min(1).max(191).optional().nullable(),
    /** Utilisateur principal (secrétaire général, pasteur…) lié à ce compte. */
    parentUserId: zod_1.z.number().int().positive().optional().nullable(),
});
exports.changePasswordSchema = zod_1.z.object({
    currentPassword: zod_1.z.string().min(1),
    newPassword: zod_1.z.string().min(8),
});
