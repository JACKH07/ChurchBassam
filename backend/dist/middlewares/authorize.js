"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorize = authorize;
function authorize(...allowed) {
    return (req, res, next) => {
        if (!req.auth) {
            return res.status(401).json({ message: "Non authentifié" });
        }
        if (!allowed.includes(req.auth.role)) {
            return res.status(403).json({ message: "Permission refusée" });
        }
        next();
    };
}
