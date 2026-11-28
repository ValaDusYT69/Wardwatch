import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { ReportStatusChart } from "@/components/dashboard/report-status-chart";

export default async function AdminAnalytics(){
  await requireRole("ADMIN");
  const db=await createClient();
  const {data}=await db.from("reports").select("status,category:categories(name),ward:wards(name),created_at");
  const rows=data??[];
  const statusCounts=Object.entries(rows.reduce<Record<string,number>>((acc,row)=>{acc[row.status]=(acc[row.status]??0)+1;return acc;},{}));
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Analytics</h1></div>
      <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statusCounts.map(([status,count]) => (
          <article key={status} className="surface rounded-2xl p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">{status}</p><p className="mt-3 text-3xl font-bold text-slate-950">{count}</p></article>
        ))}
      </section>
      <section className="surface mt-7 rounded-2xl p-5 sm:p-6">
        <h2 className="font-bold text-slate-950">Reports by status</h2>
        <div className="mt-5"><ReportStatusChart data={statusCounts.map(([name,count])=>({name,count}))}/></div>
      </section>
    </main>
  );
}
