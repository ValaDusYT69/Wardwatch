import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

export default async function AuditLogs(){
  await requireRole("ADMIN");
  const db=await createClient();
  const {data}=await db.from("audit_logs").select("id,action,entity_type,entity_id,metadata,created_at").order("created_at",{ascending:false}).limit(200);
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Audit logs</h1></div>
      <section className="mt-7 grid max-w-4xl gap-3">
        {(data??[]).map((log) => (
          <article key={log.id} className="surface rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-slate-950">{log.action}</h2><span className="text-xs text-slate-400">{new Date(log.created_at).toLocaleString()}</span></div>
            <p className="mt-2 text-sm text-slate-600">{log.entity_type}{log.entity_id ? ` · ${log.entity_id}` : ""}</p>
          </article>
        ))}
        {!(data??[]).length && <div className="surface rounded-2xl px-6 py-16 text-center"><p className="font-bold text-slate-950">No audit events</p></div>}
      </section>
    </main>
  );
}
