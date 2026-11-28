import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <DashboardShell role="ADMIN">{children}</DashboardShell>;
}
