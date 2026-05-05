"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const DB_UNAVAILABLE_FR = "Impossible de joindre la base MySQL. Vérifiez que le serveur tourne, que la base « churchbassam » existe, et que DATABASE_URL dans backend/.env correspond à un utilisateur valide (ex. prisma/sql/create-mysql-user.sql ou docker compose up -d db).";
function errorHandler(err, _req, res, _next) {
    if (err instanceof zod_1.ZodError) {
        return res.status(400).json({
            message: "Validation échouée",
            errors: err.flatten().fieldErrors,
        });
    }
    if (err instanceof client_1.Prisma.PrismaClientInitializationError) {
        console.error(err);
        return res.status(503).json({ message: DB_UNAVAILABLE_FR });
    }
    if (err instanceof Error) {
        console.error(err);
        const msg = err.message || "";
        if (/Authentication failed|P1000|P1001|Can't reach database/i.test(msg)) {
            return res.status(503).json({ message: DB_UNAVAILABLE_FR });
        }
        return res.status(500).json({ message: err.message || "Erreur serveur" });
    }
    return res.status(500).json({ message: "Erreur serveur" });
}
