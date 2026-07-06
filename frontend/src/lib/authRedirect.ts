import { ROLES_DASHBOARD, type Role } from "@/api/client";

export const LOGIN_PATH = "/login";

export function getPostLoginPath(role: Role): string {
  if (role === "MEMBRE") return "/membre";
  if (ROLES_DASHBOARD.includes(role)) return "/dashboard";
  return LOGIN_PATH;
}

export function canAccessApp(role: Role): boolean {
  return role === "MEMBRE" || ROLES_DASHBOARD.includes(role);
}
