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

export const ROLES_PRESENCES: Role[] = [
  "SUPER_ADMIN",
  "PASTEUR",
  "ANCIEN",
  "SECRETAIRE",
  "RESPONSABLE",
];

export const ROLES_CULTES_LECTURE: Role[] = [...ROLES_PRESENCES, "TRESORIER"];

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

export const ROLES_PARAMETRES: Role[] = ["SUPER_ADMIN"];
