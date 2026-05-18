"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = login;
exports.register = register;
exports.me = me;
exports.changePassword = changePassword;
exports.logout = logout;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const client_1 = require("@prisma/client");
const prisma_1 = require("../prisma");
const authTokens_1 = require("../utils/authTokens");
const communautes_1 = require("../constants/communautes");
const permissions_1 = require("../constants/permissions");
/** Rôles créables par le super admin depuis Paramètres (pas pasteur / super admin). */
const ROLES_ASSIGNABLE_BY_SUPER_ADMIN = [
    client_1.Role.ANCIEN,
    client_1.Role.SECRETAIRE,
    client_1.Role.TRESORIER,
    client_1.Role.RESPONSABLE,
    client_1.Role.MEMBRE,
];
async function login(req, res) {
    const { email, password } = req.body;
    const user = (await prisma_1.prisma.user.findUnique({
        where: { email },
    }));
    if (!user || !user.isActive) {
        return res.status(401).json({ message: "Identifiants invalides" });
    }
    const ok = await bcryptjs_1.default.compare(password, user.password);
    if (!ok) {
        return res.status(401).json({ message: "Identifiants invalides" });
    }
    const token = (0, authTokens_1.signToken)({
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
async function register(req, res) {
    const { email, password, role, fideleId, communauteZone, parentUserId, } = req.body;
    const requester = req.auth;
    if (!permissions_1.ROLES_REGISTER.includes(requester.role)) {
        return res.status(403).json({ message: "Permission refusée" });
    }
    const exists = await prisma_1.prisma.user.findUnique({ where: { email } });
    if (exists) {
        return res.status(409).json({ message: "Email déjà utilisé" });
    }
    if (parentUserId != null) {
        const parent = await prisma_1.prisma.user.findUnique({ where: { id: parentUserId } });
        if (!parent) {
            return res.status(400).json({ message: "Compte principal (parentUserId) introuvable" });
        }
    }
    const newRole = role ?? client_1.Role.MEMBRE;
    if (!ROLES_ASSIGNABLE_BY_SUPER_ADMIN.includes(newRole)) {
        return res.status(400).json({
            message: "Ce rôle ne peut pas être créé ici. Les comptes pasteur et super administrateur se configurent via le seed ou les variables d'environnement.",
        });
    }
    const hash = await bcryptjs_1.default.hash(password, 10);
    const zonePourSecretaire = newRole === client_1.Role.SECRETAIRE && communauteZone != null
        ? (0, communautes_1.communauteZoneForStorage)(String(communauteZone))
        : null;
    if (newRole === client_1.Role.SECRETAIRE && !zonePourSecretaire) {
        return res.status(400).json({
            message: "Indiquez une communauté valide : GRAND BASSAM, YAOU ou MODESTE.",
        });
    }
    const user = (await prisma_1.prisma.user.create({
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
    }));
    return res.status(201).json({
        id: user.id,
        email: user.email,
        role: user.role,
        communauteZone: user.communauteZone,
        parentUserId: user.parentUserId,
    });
}
async function me(req, res) {
    const user = (await prisma_1.prisma.user.findUnique({
        where: { id: req.auth.userId },
        include: { fidele: true },
    }));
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
        fidele: user.fidele,
    });
}
async function changePassword(req, res) {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma_1.prisma.user.findUnique({ where: { id: req.auth.userId } });
    if (!user) {
        return res.status(404).json({ message: "Utilisateur introuvable" });
    }
    const ok = await bcryptjs_1.default.compare(currentPassword, user.password);
    if (!ok) {
        return res.status(400).json({ message: "Mot de passe actuel incorrect" });
    }
    const hash = await bcryptjs_1.default.hash(newPassword, 10);
    await prisma_1.prisma.user.update({
        where: { id: user.id },
        data: { password: hash },
    });
    return res.json({ message: "Mot de passe mis à jour" });
}
function logout(_req, res) {
    return res.json({ message: "Déconnexion côté client : supprimez le token" });
}
