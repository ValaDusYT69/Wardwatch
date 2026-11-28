import type { UserRole } from "../../types/workflow";

const rolePrefixes: Record<UserRole, string> = {
  CITIZEN: "/citizen",
  ADMIN: "/admin",
  AUTHORITY: "/authority",
};

export function canAccessPath(role: UserRole, pathname: string): boolean {
  return pathname === rolePrefixes[role] || pathname.startsWith(`${rolePrefixes[role]}/`);
}

export function hasRequiredRole(role: UserRole, allowedRoles: readonly UserRole[]): boolean {
  return allowedRoles.includes(role);
}
