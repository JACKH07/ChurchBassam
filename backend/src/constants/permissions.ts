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
];

export const ROLES_EDIT_FIDELES: Role[] = [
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

export const ROLES_PARAMETRES: Role[] = [Role.SUPER_ADMIN];

/** Consultation des cultes (ex. saisie offrandes côté trésorier) */
export const ROLES_CULTE_LECTURE: Role[] = [...ROLES_PRESENCES, Role.TRESORIER];
