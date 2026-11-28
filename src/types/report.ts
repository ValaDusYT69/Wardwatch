import type { Priority, ReportStatus } from "./workflow";
export interface Report { id: string; reference_number: string; title: string; description: string; status: ReportStatus; priority: Priority; category_id: string; ward_id: string; citizen_id: string; latitude: number; longitude: number; address: string; created_at: string; updated_at: string; }
