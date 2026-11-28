import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/forms/profile-form";

export default async function CitizenProfile(){
  const p=await requireRole("CITIZEN");
  const db=await createClient();
  const {data}=await db.from("profiles").select("full_name,phone").eq("id",p.id).maybeSingle();
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Account</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">My profile</h1></div>
      <section className="surface mt-7 max-w-2xl rounded-2xl p-5 sm:p-7">
        <p className="mb-6 text-sm leading-6 text-slate-600">Keep contact details current so account and reporting activity remain accurate.</p>
        <ProfileForm fullName={data?.full_name??""} phone={data?.phone??""}/>
      </section>
    </main>
  );
}
