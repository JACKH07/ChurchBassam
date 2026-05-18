"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fideleWhereCommunaute = fideleWhereCommunaute;
exports.mergeFideleWhere = mergeFideleWhere;
exports.presenceWhereFideleCommunaute = presenceWhereFideleCommunaute;
const client_1 = require("@prisma/client");
function fideleWhereCommunaute(auth) {
    if (auth.role === client_1.Role.SECRETAIRE &&
        auth.communauteZone &&
        auth.communauteZone.trim().length > 0) {
        return { zone: auth.communauteZone.trim() };
    }
    return {};
}
function mergeFideleWhere(base, auth) {
    const scope = fideleWhereCommunaute(auth);
    if (Object.keys(scope).length === 0)
        return base;
    const keys = Object.keys(base);
    if (keys.length === 0)
        return scope;
    return { AND: [base, scope] };
}
function presenceWhereFideleCommunaute(auth) {
    const scope = fideleWhereCommunaute(auth);
    if (Object.keys(scope).length === 0)
        return {};
    return { fidele: scope };
}
