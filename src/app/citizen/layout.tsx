import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const instant = false;

export default function CitizenLayout({ children }: { children: ReactNode }) {
  return <DashboardShell role="CITIZEN">{children}</DashboardShell>;
}
