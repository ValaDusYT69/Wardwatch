import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

export default async function AdminUsers(){
  await requireRole("ADMIN");
  const db=await createClient();
  const {data}=await db.from("profiles").select("id,full_name,role,phone").order("full_name").limit(100);
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Users</h1></div>
      <div className="surface mt-7 overflow-x-auto rounded-2xl">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-5 py-3">Phone</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{(data??[]).map((user)=><tr className="hover:bg-slate-50" key={user.id}><td className="px-5 py-4 font-bold text-slate-900">{user.full_name||"Unnamed"}</td><td className="px-4 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{user.role}</span></td><td className="px-5 py-4 text-slate-500">{user.phone||"-"}</td></tr>)}</tbody>
        </table>
      </div>
    </main>
  );
}
