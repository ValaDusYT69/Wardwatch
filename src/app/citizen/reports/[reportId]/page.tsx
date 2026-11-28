import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { ReportImageGallery } from "@/components/reports/report-image-gallery";
import { ReopenButton } from "@/components/reports/reopen-button";
import { ReportLocationMap } from "@/components/maps/report-location-map";

type ReportDetailParams = Promise<{ reportId: string }>;

export default async function ReportDetail({params}:{params:ReportDetailParams}){
  const p=await requireRole("CITIZEN");
  const db=await createClient();
  const {data}=await db.from("reports").select("*,category:categories(name),ward:wards(name),department:assignments(department:departments(name),authority:profiles(full_name)),report_media(*),status_history(*)").eq("id",(await params).reportId).eq("citizen_id",p.id).maybeSingle();
  if(!data)notFound();
  const category=Array.isArray(data.category)?data.category[0]:data.category;
  const ward=Array.isArray(data.ward)?data.ward[0]:data.ward;
  const media=Array.isArray(data.report_media)?data.report_media:[];
  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-slate-500">{data.reference_number}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">{data.title}</h1></div>
        <span className="rounded-full bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">{data.status}</span>
      </div>
      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-5">
          <section className="surface rounded-2xl p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Report details</p>
            <p className="mt-4 leading-7 text-slate-700">{data.description}</p>
            <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div><dt className="text-xs font-bold text-slate-400">Category</dt><dd className="mt-1 font-semibold text-slate-800">{category?.name ?? "Not available"}</dd></div>
              <div><dt className="text-xs font-bold text-slate-400">Ward</dt><dd className="mt-1 font-semibold text-slate-800">{ward?.name ?? "Not available"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Address</dt><dd className="mt-1 font-semibold text-slate-800">{data.address}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Location</dt><dd className="mt-1 font-semibold text-slate-800">{data.latitude}, {data.longitude}</dd></div>
            </dl>
            <div className="mt-5">
              <ReportLocationMap latitude={Number(data.latitude)} longitude={Number(data.longitude)} />
            </div>
          </section>
          {data.review_remarks && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><h2 className="font-bold text-amber-950">Administrative feedback</h2><p className="mt-2 text-sm leading-6 text-amber-900">{data.review_remarks}</p></div>}
          <section className="surface rounded-2xl p-5 sm:p-6"><h2 className="font-bold text-slate-950">Initial photographs</h2><div className="mt-4"><ReportImageGallery media={media} kinds={["INITIAL"]}/></div></section>
          <section className="surface rounded-2xl p-5 sm:p-6"><h2 className="font-bold text-slate-950">Resolution evidence</h2><div className="mt-4"><ReportImageGallery media={media} kinds={["BEFORE","AFTER"]}/></div></section>
        </div>
        <aside className="grid h-fit gap-5">
          {data.status === "RESOLVED" && <ReopenButton reportId={data.id}/>}
          <section className="surface rounded-2xl p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Status timeline</p>
            <ol className="mt-5 grid gap-4">
              {(data.status_history ?? []).map((h:{id:string;to_status:string;created_at:string;remarks:string|null}) => (
                <li className="relative border-l-2 border-indigo-100 pl-4" key={h.id}>
                  <span className="absolute -left-[5px] top-1 size-2 rounded-full bg-indigo-600" />
                  <p className="font-bold text-slate-850">{h.to_status}</p>
                  <p className="mt-1 text-xs text-slate-500">{new Date(h.created_at).toLocaleString()}</p>
                  {h.remarks && <p className="mt-2 text-sm text-slate-600">{h.remarks}</p>}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </main>
  );
}
