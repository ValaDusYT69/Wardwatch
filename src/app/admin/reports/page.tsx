import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { AdminReportTable } from "@/components/reports/admin-report-table";

export default async function AdminReports() {
  await requireRole("ADMIN");
  const db = await createClient();
  const { data: rows } = await db
    .from("reports")
    .select("id,reference_number,title,status,priority,created_at,category:categories(name),ward:wards(name)")
    .order("created_at", { ascending: false });
  const data = rows ?? [];

  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-slate-500">Operations</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Reports</h1></div>
        <div className="text-sm text-slate-500">{data.length} records</div>
      </div>
      <div className="mt-7">
        <AdminReportTable data={data as Parameters<typeof AdminReportTable>[0]["data"]}/>
      </div>
    </main>
  );
}
