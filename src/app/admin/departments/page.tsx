import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { DepartmentForm } from "@/components/admin/department-form";

export default async function AdminDepartments() {
  await requireRole("ADMIN");
  const db = await createClient();
  const { data } = await db.from("departments").select("id,name,description").order("name");
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Departments</h1></div>
      <div className="mt-7 max-w-2xl"><DepartmentForm /></div>
      <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(data ?? []).map((item) => (
          <article key={item.id} className="surface rounded-2xl p-5">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Department</span>
            <h2 className="mt-3 font-bold text-slate-950">{item.name}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{item.description || "No description"}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
