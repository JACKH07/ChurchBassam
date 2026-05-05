"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROLES_CULTE_LECTURE = exports.ROLES_PARAMETRES = exports.ROLES_RAPPORTS = exports.ROLES_FINANCES = exports.ROLES_PRESENCES = exports.ROLES_IMPORT_EXPORT_FIDELES = exports.ROLES_EDIT_FIDELES = exports.ROLES_VIEW_FIDELES = exports.ROLES_DASHBOARD = void 0;
const client_1 = require("@prisma/client");
exports.ROLES_DASHBOARD = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.PASTEUR,
    client_1.Role.ANCIEN,
    client_1.Role.SECRETAIRE,
    client_1.Role.TRESORIER,
    client_1.Role.RESPONSABLE,
];
exports.ROLES_VIEW_FIDELES = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.PASTEUR,
    client_1.Role.ANCIEN,
    client_1.Role.SECRETAIRE,
    client_1.Role.RESPONSABLE,
];
exports.ROLES_EDIT_FIDELES = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.PASTEUR,
    client_1.Role.SECRETAIRE,
];
exports.ROLES_IMPORT_EXPORT_FIDELES = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.PASTEUR,
    client_1.Role.SECRETAIRE,
];
exports.ROLES_PRESENCES = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.PASTEUR,
    client_1.Role.ANCIEN,
    client_1.Role.SECRETAIRE,
    client_1.Role.RESPONSABLE,
];
exports.ROLES_FINANCES = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.PASTEUR,
    client_1.Role.TRESORIER,
];
exports.ROLES_RAPPORTS = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.PASTEUR,
    client_1.Role.SECRETAIRE,
    client_1.Role.TRESORIER,
];
exports.ROLES_PARAMETRES = [client_1.Role.SUPER_ADMIN];
/** Consultation des cultes (ex. saisie offrandes côté trésorier) */
exports.ROLES_CULTE_LECTURE = [...exports.ROLES_PRESENCES, client_1.Role.TRESORIER];
