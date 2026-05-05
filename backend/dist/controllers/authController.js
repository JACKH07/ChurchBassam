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
const prisma_1 = require("../prisma");
const authTokens_1 = require("../utils/authTokens");
const client_1 = require("@prisma/client");
async function login(req, res) {
    const { email, password } = req.body;
    const user = await prisma_1.prisma.user.findUnique({ where: { email } });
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
        },
    });
}
async function register(req, res) {
    const { email, password, role, fideleId } = req.body;
    const requester = req.auth;
    if (requester.role !== client_1.Role.SUPER_ADMIN) {
        return res.status(403).json({ message: "Permission refusée" });
    }
    const exists = await prisma_1.prisma.user.findUnique({ where: { email } });
    if (exists) {
        return res.status(409).json({ message: "Email déjà utilisé" });
    }
    const hash = await bcryptjs_1.default.hash(password, 10);
    const newRole = role ?? client_1.Role.MEMBRE;
    const user = await prisma_1.prisma.user.create({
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
async function me(req, res) {
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: req.auth.userId },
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
