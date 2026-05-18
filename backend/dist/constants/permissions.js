"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROLES_ANNONCES_GESTION = exports.ROLES_CULTES_SUPPRESSION = exports.ROLES_CULTES_GESTION = exports.ROLES_CULTES_CREATION = exports.ROLES_CULTES_MENU = exports.ROLES_CULTE_LECTURE = exports.ROLES_DASHBOARD_PAR_COMMUNAUTE = exports.ROLES_DIRECTION = exports.ROLES_REGISTER = exports.ROLES_PARAMETRES = exports.ROLES_ACTIVITES_GESTION = exports.ROLES_ACTIVITES_LECTURE = exports.ROLES_SUPER_ADMIN_ONLY = exports.ROLES_MENU_PASTEUR_SUPER = exports.ROLES_RAPPORTS = exports.ROLES_FINANCES = exports.ROLES_PRESENCES = exports.ROLES_IMPORT_EXPORT_FIDELES = exports.ROLES_EDIT_FIDELES = exports.ROLES_VIEW_FIDELES = exports.ROLES_DASHBOARD = void 0;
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
    client_1.Role.TRESORIER,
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
/** Menu partagé pasteur + super administrateur. */
exports.ROLES_MENU_PASTEUR_SUPER = [client_1.Role.PASTEUR, client_1.Role.SUPER_ADMIN];
/** Réservé au super administrateur (paramètres). */
exports.ROLES_SUPER_ADMIN_ONLY = [client_1.Role.SUPER_ADMIN];
exports.ROLES_ACTIVITES_LECTURE = [...exports.ROLES_DASHBOARD];
/** Création / modification d’activités : super admin et secrétaires. */
exports.ROLES_ACTIVITES_GESTION = [client_1.Role.SUPER_ADMIN, client_1.Role.SECRETAIRE];
exports.ROLES_PARAMETRES = exports.ROLES_SUPER_ADMIN_ONLY;
/** Création de comptes utilisateurs : super admin uniquement. */
exports.ROLES_REGISTER = exports.ROLES_SUPER_ADMIN_ONLY;
exports.ROLES_DIRECTION = [client_1.Role.PASTEUR, client_1.Role.SUPER_ADMIN];
/** Tableau de bord ventilé par communauté (pasteur, super admin). */
exports.ROLES_DASHBOARD_PAR_COMMUNAUTE = [client_1.Role.PASTEUR, client_1.Role.SUPER_ADMIN];
/** Consultation des cultes (saisie offrandes côté trésorier). */
exports.ROLES_CULTE_LECTURE = [...exports.ROLES_PRESENCES, client_1.Role.TRESORIER];
/** Menu Cultes : gestion + trésorier (offrandes). */
exports.ROLES_CULTES_MENU = [client_1.Role.SUPER_ADMIN, client_1.Role.SECRETAIRE, client_1.Role.TRESORIER];
/** Création de cultes : super admin, secrétaires et trésorier (séances pour offrandes). */
exports.ROLES_CULTES_CREATION = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.SECRETAIRE,
    client_1.Role.TRESORIER,
];
/** Modification détail culte (présences, prédicateur…) : super admin et secrétaires. */
exports.ROLES_CULTES_GESTION = [client_1.Role.SUPER_ADMIN, client_1.Role.SECRETAIRE];
/** Suppression d’un culte : super admin, secrétaires et trésorier. */
exports.ROLES_CULTES_SUPPRESSION = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.SECRETAIRE,
    client_1.Role.TRESORIER,
];
/** Annonces : super admin et secrétaires. */
exports.ROLES_ANNONCES_GESTION = [client_1.Role.SUPER_ADMIN, client_1.Role.SECRETAIRE];
