"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBody = validateBody;
exports.validateQuery = validateQuery;
function validateBody(schema) {
    return (req, res, next) => {
        const r = schema.safeParse(req.body);
        if (!r.success) {
            return res.status(400).json({
                message: "Validation échouée",
                errors: r.error.flatten().fieldErrors,
            });
        }
        req.body = r.data;
        next();
    };
}
function validateQuery(schema) {
    return (req, res, next) => {
        const r = schema.safeParse(req.query);
        if (!r.success) {
            return res.status(400).json({
                message: "Validation échouée",
                errors: r.error.flatten().fieldErrors,
            });
        }
        req.validatedQuery = r.data;
        next();
    };
}
