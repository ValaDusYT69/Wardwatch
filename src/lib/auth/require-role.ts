import { redirect } from "next/navigation";
import type { UserRole } from "@/types/workflow";
import { requireUser } from "./require-user";
export async function requireRole(...roles: UserRole[]) {
  const profile = await requireUser();
  if (!roles.includes(profile.role)) redirect("/unauthorized");
  return profile;
}
