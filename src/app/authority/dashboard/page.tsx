import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/dashboard/stat-card";

export default async function AuthorityDashboard() {
  const p = await requireRole("AUTHORITY");
  const db = await createClient();
  const { data: rows } = await db
    .from("assignments")
    .select("id,accepted_at,started_at,created_at,report:reports(id,title,status,priority,ward:wards(name))")
    .eq("authority_id", p.id)
    .order("created_at", { ascending: false })
    .limit(6);
  const data = rows ?? [];
  return (
    <main className="px-5 py-7 sm:px-8">
      <div>
        <p className="text-sm font-semibold text-slate-500">Authority workspace</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Assigned operations</h1>
      </div>
      <section className="mt-7 grid gap-4 sm:grid-cols-3">
        <StatCard label="Assigned" value={data.length} detail="Visible task records" />
        <StatCard label="Awaiting acceptance" value={data.filter((item) => !item.accepted_at).length} />
        <StatCard label="In progress" value={data.filter((item) => item.started_at).length} />
      </section>
      <section className="surface mt-7 overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-slate-950">Recent assignments</h2>
          <Link className="flex items-center gap-1 text-sm font-bold text-indigo-700" href="/authority/tasks">View tasks <ArrowRight className="size-4" /></Link>
        </div>
        {data.length ? (
          <div className="divide-y divide-slate-100">
            {data.map((item) => {
              const report = Array.isArray(item.report) ? item.report[0] : item.report;
              return (
                <Link href={`/authority/tasks/${item.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50" key={item.id}>
                  <div className="min-w-0"><p className="truncate font-bold text-slate-900">{report?.title ?? "Assigned report"}</p><p className="mt-1 text-xs text-slate-500">{report?.status ?? "Assignment"}</p></div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">{report?.priority ?? "NORMAL"}</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="px-5 py-12 text-center text-sm text-slate-500">No assigned tasks are available.</div>
        )}
      </section>
    </main>
  );
}
