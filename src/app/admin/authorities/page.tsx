import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

export default async function AdminAuthorities(){
  await requireRole("ADMIN");
  const db=await createClient();
  const {data}=await db.from("profiles").select("id,full_name,role,department_id").eq("role","AUTHORITY").order("full_name");
  const {data:departments}=await db.from("departments").select("id,name");
  const departmentNames=new Map((departments??[]).map(department=>[department.id,department.name]));
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Authorities</h1></div>
      <section className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(data??[]).map((item) => (
          <article key={item.id} className="surface rounded-2xl p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">{(item.full_name||"U").charAt(0).toUpperCase()}</span>
              <div className="min-w-0"><h2 className="truncate font-bold text-slate-950">{item.full_name||"Unnamed authority"}</h2><p className="mt-1 text-sm text-slate-500">{item.department_id?departmentNames.get(item.department_id)||"Unknown department":"No department"}</p></div>
            </div>
          </article>
        ))}
        {!(data??[]).length && <div className="surface col-span-full rounded-2xl px-6 py-16 text-center"><p className="font-bold text-slate-950">No authorities found</p></div>}
      </section>
    </main>
  );
}
