import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const instant = false;

export default function AuthorityLayout({ children }: { children: ReactNode }) {
  return <DashboardShell role="AUTHORITY">{children}</DashboardShell>;
}
