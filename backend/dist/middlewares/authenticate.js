"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const prisma_1 = require("../prisma");
async function authenticate(req, res, next) {
    if (process.env.DISABLE_AUTH === "1" || process.env.DISABLE_AUTH === "true") {
        try {
            const admin = await prisma_1.prisma.user.findFirst({
                where: { role: "SUPER_ADMIN", isActive: true },
                orderBy: { id: "asc" },
            });
            if (!admin) {
                return res.status(503).json({
                    message: "Mode sans connexion : créez un administrateur (npm run db:seed ou db:set-admin-password dans backend/).",
                });
            }
            req.auth = {
                userId: admin.id,
                email: admin.email,
                role: admin.role,
            };
            return next();
        }
        catch (e) {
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
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        const user = await prisma_1.prisma.user.findUnique({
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
    }
    catch {
        return res.status(401).json({ message: "Token invalide ou expiré" });
    }
}
