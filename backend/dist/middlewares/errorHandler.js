"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const zod_1 = require("zod");
function errorHandler(err, _req, res, _next) {
    if (err instanceof zod_1.ZodError) {
        return res.status(400).json({
            message: "Validation échouée",
            errors: err.flatten().fieldErrors,
        });
    }
    if (err instanceof Error) {
        console.error(err);
        return res.status(500).json({ message: err.message || "Erreur serveur" });
    }
    return res.status(500).json({ message: "Erreur serveur" });
}
