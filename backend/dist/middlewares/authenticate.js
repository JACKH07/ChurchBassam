"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const prisma_1 = require("../prisma");
const library_1 = require("@prisma/client/runtime/library");
function messageAuthPrismaCatch(e) {
    if (e instanceof library_1.PrismaClientKnownRequestError && e.code === "P2022") {
        return ("Schéma BDD désynchronisé : une colonne attendue par l’application est absente (ex. User.communauteZone). " +
            "Depuis le dossier backend, exécutez : npx prisma db push — ou appliquez le script prisma/sql/add-user-communaute.sql sur la base MariaDB, puis redémarrez le backend.");
    }
    if (e instanceof library_1.PrismaClientKnownRequestError &&
        (e.code === "P1001" || e.code === "P1002" || e.code === "P1003" || e.code === "P1017")) {
        return ("Base de données inaccessible. Démarrez MariaDB (depuis le dossier du projet : docker compose up -d db), " +
            "vérifiez que le port dans backend/.env (DATABASE_URL, ex. 3308) correspond à docker-compose, puis redémarrez le backend.");
    }
    return ("Base de données inaccessible. Démarrez MariaDB (depuis le dossier du projet : docker compose up -d db), " +
        "vérifiez que le port dans backend/.env (DATABASE_URL, ex. 3308) correspond à docker-compose, puis redémarrez le backend.");
}
async function authFromBearer(req, res) {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token)
        return false;
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        res.status(500).json({ message: "Configuration JWT manquante" });
        return true;
    }
    try {
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        const user = (await prisma_1.prisma.user.findUnique({
            where: { id: decoded.userId },
            select: {
                id: true,
                email: true,
                role: true,
                isActive: true,
                communauteZone: true,
                parentUserId: true,
            },
        }));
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
    }
    catch {
        res.status(401).json({ message: "Token invalide ou expiré" });
        return true;
    }
}
async function authAsDefaultAdmin(req, res) {
    try {
        let admin = (await prisma_1.prisma.user.findFirst({
            where: { role: "SUPER_ADMIN" },
            orderBy: { id: "asc" },
        }));
        if (!admin) {
            admin = (await prisma_1.prisma.user.findFirst({
                where: { role: "PASTEUR" },
                orderBy: { id: "asc" },
            }));
        }
        if (!admin) {
            res.status(503).json({
                message: "Mode sans connexion : créez un administrateur (npm run db:seed ou db:set-admin-password dans backend/).",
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
    }
    catch (e) {
        console.error(e);
        res.status(503).json({ message: messageAuthPrismaCatch(e) });
        return true;
    }
}
async function authenticate(req, res, next) {
    const disableAuth = process.env.DISABLE_AUTH === "1" || process.env.DISABLE_AUTH === "true";
    if (disableAuth) {
        const handled = await authFromBearer(req, res);
        if (handled) {
            if (req.auth)
                return next();
            return;
        }
        const defaulted = await authAsDefaultAdmin(req, res);
        if (defaulted) {
            if (req.auth)
                return next();
            return;
        }
        return;
    }
    const handled = await authFromBearer(req, res);
    if (!handled) {
        return res.status(401).json({ message: "Non authentifié" });
    }
    if (!req.auth)
        return;
    next();
}
