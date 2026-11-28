import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/dashboard/stat-card";

export default async function CitizenDashboard() {
  const p = await requireRole("CITIZEN");
  const db = await createClient();
  const { data: rows } = await db
    .from("reports")
    .select("id,reference_number,title,status,created_at")
    .eq("citizen_id", p.id)
    .order("created_at", { ascending: false })
    .limit(5);
  const { data: statusRows } = await db.from("reports").select("status").eq("citizen_id", p.id);
  const data = statusRows ?? [];
  const reports = rows ?? [];
  const count = (statuses: string[]) => data.filter((item) => statuses.includes(item.status)).length;

  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-sm font-semibold text-slate-500">Citizen workspace</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Welcome back{p.full_name ? `, ${p.full_name.split(" ")[0]}` : ""}</h1>
        </div>
        <Link className="primary-button" href="/citizen/reports/new"><Plus className="size-4" />Report an issue</Link>
      </div>

      <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total reports" value={data.length} detail="All submitted reports" />
        <StatCard label="Pending" value={count(["SUBMITTED", "UNDER_REVIEW", "VERIFIED", "ASSIGNED", "ACCEPTED"])} detail="Awaiting progress" />
        <StatCard label="In progress" value={count(["IN_PROGRESS", "RESOLUTION_SUBMITTED", "REVISION_REQUESTED"])} detail="Active resolutions" />
        <StatCard label="Resolved" value={count(["RESOLVED"])} detail="Closed reports" />
      </section>

      <section className="mt-7 grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="surface overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Activity</p><h2 className="mt-1 font-bold text-slate-950">Recent reports</h2></div>
            <Link className="flex items-center gap-1 text-sm font-bold text-indigo-700" href="/citizen/reports">View all <ArrowRight className="size-4" /></Link>
          </div>
          {reports.length ? (
            <div className="divide-y divide-slate-100">
              {reports.map((report) => (
                <Link href={`/citizen/reports/${report.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50" key={report.id}>
                  <div className="min-w-0"><p className="truncate font-bold text-slate-900">{report.title}</p><p className="mt-1 text-xs text-slate-500">{report.reference_number}</p></div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{report.status}</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-5 py-12 text-center">
              <p className="font-bold text-slate-900">No reports yet</p>
              <p className="mt-2 text-sm text-slate-500">Start with a location, description and photo.</p>
              <Link className="secondary-button mt-5" href="/citizen/reports/new">Create your first report</Link>
            </div>
          )}
        </div>
        <aside className="surface rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Guidance</p>
          <h2 className="mt-2 font-bold text-slate-950">Reporting checklist</h2>
          <ol className="mt-5 grid gap-4 text-sm text-slate-600">
            <li><b className="mr-2 text-indigo-600">1</b>Add an accurate location.</li>
            <li><b className="mr-2 text-indigo-600">2</b>Describe the issue clearly.</li>
            <li><b className="mr-2 text-indigo-600">3</b>Upload useful photographs.</li>
          </ol>
        </aside>
      </section>
    </main>
  );
}
