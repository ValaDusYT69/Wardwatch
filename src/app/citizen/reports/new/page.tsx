import { requireRole } from "@/lib/auth/require-role";
import { ReportForm } from "@/components/forms/report-form";

export default async function NewReport() {
  await requireRole("CITIZEN");
  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="max-w-5xl">
        <p className="text-sm font-semibold text-slate-500">Citizen workspace</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Report an issue</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Provide the location, category and evidence needed for administrative review.</p>
      </div>
      <div className="surface mt-7 max-w-5xl rounded-2xl p-5 sm:p-7"><ReportForm /></div>
    </main>
  );
}
