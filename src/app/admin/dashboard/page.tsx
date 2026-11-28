import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/dashboard/stat-card";

export default async function AdminDashboard() {
  await requireRole("ADMIN");
  const db = await createClient();
  const { data: rows } = await db.from("reports").select("id,reference_number,title,status,priority,created_at").order("created_at", { ascending: false }).limit(6);
  const { data: statusRows } = await db.from("reports").select("status");
  const data = statusRows ?? [];
  const reports = rows ?? [];
  const count = (statuses: string[]) => data.filter((item) => statuses.includes(item.status)).length;

  return (
    <main className="px-5 py-7 sm:px-8">
      <div>
        <p className="text-sm font-semibold text-slate-500">Administration</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Operations overview</h1>
      </div>
      <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total complaints" value={data.length} detail="All report records" />
        <StatCard label="Pending verification" value={count(["SUBMITTED", "UNDER_REVIEW"])} detail="Needs administrative review" />
        <StatCard label="In progress" value={count(["ASSIGNED", "ACCEPTED", "IN_PROGRESS", "RESOLUTION_SUBMITTED", "REVISION_REQUESTED"])} detail="Assigned workflow activity" />
        <StatCard label="Resolved" value={count(["RESOLVED"])} detail="Closed reports" />
      </section>
      <section className="surface mt-7 overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Queue</p><h2 className="mt-1 font-bold text-slate-950">Recent complaints</h2></div>
          <Link className="flex items-center gap-1 text-sm font-bold text-indigo-700" href="/admin/reports">View reports <ArrowRight className="size-4" /></Link>
        </div>
        {reports.length ? (
          <div className="divide-y divide-slate-100">
            {reports.map((report) => (
              <Link href={`/admin/reports/${report.id}`} className="grid gap-3 px-5 py-4 hover:bg-slate-50 sm:grid-cols-[1fr_auto_auto]" key={report.id}>
                <div className="min-w-0"><p className="truncate font-bold text-slate-900">{report.title}</p><p className="mt-1 text-xs text-slate-500">{report.reference_number}</p></div>
                <span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{report.status}</span>
                <span className="w-fit rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">{report.priority}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="px-5 py-12 text-center text-sm text-slate-500">No reports are available.</div>
        )}
      </section>
    </main>
  );
}
