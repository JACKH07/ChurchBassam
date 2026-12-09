import { Role } from "@prisma/client";

export const ROLES_DASHBOARD: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.ANCIEN,
  Role.SECRETAIRE,
  Role.TRESORIER,
  Role.RESPONSABLE,
];

export const ROLES_VIEW_FIDELES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.ANCIEN,
  Role.SECRETAIRE,
  Role.RESPONSABLE,
  Role.TRESORIER,
];

export const ROLES_EDIT_FIDELES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.SECRETAIRE,
  Role.RESPONSABLE,
];

/** Suppression de fiches fidèles (pas le responsable de département). */
export const ROLES_DELETE_FIDELES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.SECRETAIRE,
];

export const ROLES_IMPORT_EXPORT_FIDELES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.SECRETAIRE,
];

export const ROLES_PRESENCES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.ANCIEN,
  Role.SECRETAIRE,
  Role.RESPONSABLE,
];

export const ROLES_FINANCES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.TRESORIER,
];

export const ROLES_RAPPORTS: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.SECRETAIRE,
  Role.TRESORIER,
];

/** Menu partagé pasteur + super administrateur. */
export const ROLES_MENU_PASTEUR_SUPER: Role[] = [Role.PASTEUR, Role.SUPER_ADMIN];

/** Réservé au super administrateur (paramètres). */
export const ROLES_SUPER_ADMIN_ONLY: Role[] = [Role.SUPER_ADMIN];

export const ROLES_ACTIVITES_LECTURE: Role[] = [...ROLES_DASHBOARD];

/** Création / modification d’activités : super admin et secrétaires. */
export const ROLES_ACTIVITES_GESTION: Role[] = [Role.SUPER_ADMIN, Role.SECRETAIRE];

export const ROLES_PARAMETRES: Role[] = ROLES_SUPER_ADMIN_ONLY;

/** Création de comptes utilisateurs : super admin uniquement. */
export const ROLES_REGISTER: Role[] = ROLES_SUPER_ADMIN_ONLY;

export const ROLES_DIRECTION: Role[] = [Role.PASTEUR, Role.SUPER_ADMIN];

/** Tableau de bord ventilé par communauté (pasteur, super admin). */
export const ROLES_DASHBOARD_PAR_COMMUNAUTE: Role[] = [Role.PASTEUR, Role.SUPER_ADMIN];

/** Consultation des cultes (saisie offrandes côté trésorier). */
export const ROLES_CULTE_LECTURE: Role[] = [...ROLES_PRESENCES, Role.TRESORIER];

/** Menu Cultes : gestion + trésorier (offrandes). */
export const ROLES_CULTES_MENU: Role[] = [Role.SUPER_ADMIN, Role.SECRETAIRE, Role.TRESORIER];

/** Création de cultes : super admin, secrétaires et trésorier (séances pour offrandes). */
export const ROLES_CULTES_CREATION: Role[] = [
  Role.SUPER_ADMIN,
  Role.SECRETAIRE,
  Role.TRESORIER,
];

/** Modification détail culte (présences, prédicateur…) : super admin et secrétaires. */
export const ROLES_CULTES_GESTION: Role[] = [Role.SUPER_ADMIN, Role.SECRETAIRE];

/** Suppression d’un culte : super admin, secrétaires et trésorier. */
export const ROLES_CULTES_SUPPRESSION: Role[] = [
  Role.SUPER_ADMIN,
  Role.SECRETAIRE,
  Role.TRESORIER,
];

/** Annonces : super admin et secrétaires. */
export const ROLES_ANNONCES_GESTION: Role[] = [Role.SUPER_ADMIN, Role.SECRETAIRE];

/** Espace Moisson — rôles pouvant entrer dans le module (contrôle fin secrétaire GN dans le contrôleur). */
export const ROLES_MOISSON_ACCES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.PCO,
  Role.SECRETAIRE,
  Role.TRESORIER,
];

/** Espace Moisson — vue globale (PCO, Pasteur, Secrétaire Général sans zone, Super Admin). */
export const ROLES_MOISSON_GLOBAL: Role[] = [
  Role.SUPER_ADMIN,
  Role.PASTEUR,
  Role.PCO,
  Role.SECRETAIRE,
];

export function isSecretaireGeneral(auth: {
  role: Role;
  communauteZone?: string | null;
}): boolean {
  return (
    auth.role === Role.SECRETAIRE &&
    (!auth.communauteZone || auth.communauteZone.trim().length === 0)
  );
}

export function canViewMoissonGlobal(auth: {
  role: Role;
  communauteZone?: string | null;
}): boolean {
  if (
    auth.role === Role.SUPER_ADMIN ||
    auth.role === Role.PASTEUR ||
    auth.role === Role.PCO
  ) {
    return true;
  }
  return isSecretaireGeneral(auth);
}

export function canViewMoissonCotisations(auth: {
  role: Role;
  communauteZone?: string | null;
}): boolean {
  return auth.role === Role.TRESORIER || canViewMoissonGlobal(auth);
}
