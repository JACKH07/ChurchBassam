import axios from "axios";

const baseURL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
  "/api";

const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;

export type Role =
  | "SUPER_ADMIN"
  | "PASTEUR"
  | "ANCIEN"
  | "SECRETAIRE"
  | "TRESORIER"
  | "RESPONSABLE"
  | "MEMBRE";

export function roleCan(
  role: Role | undefined,
  allowed: Role[]
): boolean {
  if (!role) return false;
  return allowed.includes(role);
}

export const ROLES_DASHBOARD: Role[] = [
  "SUPER_ADMIN",
  "PASTEUR",
  "ANCIEN",
  "SECRETAIRE",
  "TRESORIER",
  "RESPONSABLE",
];

export const ROLES_FIDELES: Role[] = [
  "SUPER_ADMIN",
  "PASTEUR",
  "ANCIEN",
  "SECRETAIRE",
  "RESPONSABLE",
];

/** Création / édition de fiches (responsable = son département uniquement). */
export const ROLES_EDIT_FIDELES: Role[] = [
  "SUPER_ADMIN",
  "PASTEUR",
  "SECRETAIRE",
  "RESPONSABLE",
];

/** Liste fidèles (lecture) pour cotisations / dons — sans menu Fidèles pour le trésorier. */
export const ROLES_FIDELES_LECTURE: Role[] = [...ROLES_FIDELES, "TRESORIER"];

export const ROLES_PRESENCES: Role[] = [
  "SUPER_ADMIN",
  "PASTEUR",
  "ANCIEN",
  "SECRETAIRE",
  "RESPONSABLE",
];

export const ROLES_CULTES_LECTURE: Role[] = [...ROLES_PRESENCES, "TRESORIER"];

export const ROLES_CULTES_MENU: Role[] = ["SUPER_ADMIN", "SECRETAIRE", "TRESORIER"];

export const ROLES_CULTES_CREATION: Role[] = ["SUPER_ADMIN", "SECRETAIRE", "TRESORIER"];

export const ROLES_CULTES_GESTION: Role[] = ["SUPER_ADMIN", "SECRETAIRE"];

/** Suppression d’un culte (trésorier inclus). */
export const ROLES_CULTES_SUPPRESSION: Role[] = ["SUPER_ADMIN", "SECRETAIRE", "TRESORIER"];

export const ROLES_FINANCES_GESTION: Role[] = ["SUPER_ADMIN", "PASTEUR", "TRESORIER"];

export const ROLES_ANNONCES_GESTION: Role[] = ["SUPER_ADMIN", "SECRETAIRE"];

export const ROLES_FINANCES: Role[] = [
  "SUPER_ADMIN",
  "PASTEUR",
  "TRESORIER",
];

export const ROLES_RAPPORTS: Role[] = [
  "SUPER_ADMIN",
  "PASTEUR",
  "SECRETAIRE",
  "TRESORIER",
];

export const ROLES_MENU_PASTEUR_SUPER: Role[] = ["PASTEUR", "SUPER_ADMIN"];

export const ROLES_DASHBOARD_PAR_COMMUNAUTE: Role[] = ["PASTEUR", "SUPER_ADMIN"];

export const ROLES_SUPER_ADMIN_ONLY: Role[] = ["SUPER_ADMIN"];

export const ROLES_ACTIVITES_LECTURE: Role[] = [
  "SUPER_ADMIN",
  "PASTEUR",
  "ANCIEN",
  "SECRETAIRE",
  "RESPONSABLE",
];

export const ROLES_ACTIVITES_GESTION: Role[] = ["SUPER_ADMIN", "SECRETAIRE"];

export const ROLES_PARAMETRES: Role[] = ROLES_SUPER_ADMIN_ONLY;

export const ROLES_REGISTER: Role[] = ROLES_SUPER_ADMIN_ONLY;

export const ROLES_DIRECTION: Role[] = ["PASTEUR", "SUPER_ADMIN"];

export function isDirectionRole(role: Role | undefined): boolean {
  return role !== undefined && ROLES_DIRECTION.includes(role);
}

export function isPasteurRole(role: Role | undefined): boolean {
  return role === "PASTEUR";
}

export function isSuperAdminRole(role: Role | undefined): boolean {
  return role === "SUPER_ADMIN";
}

export function isTresorierRole(role: Role | undefined): boolean {
  return role === "TRESORIER";
}
