import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { AdminReportActions } from "@/components/reports/admin-report-actions";
import { ReportImageGallery } from "@/components/reports/report-image-gallery";
import { ReportLocationMap } from "@/components/maps/report-location-map";

type AdminReportDetailParams = Promise<{ reportId: string }>;

export default async function AdminReportDetail({params}:{params:AdminReportDetailParams}){
  await requireRole("ADMIN");
  const db=await createClient();
  const {data}=await db.from("reports").select("*,category:categories(name),ward:wards(name),report_media(*),status_history(*)").eq("id",(await params).reportId).maybeSingle();
  if(!data)notFound();
  const {data:resolutions}=await db.from("resolution_submissions").select("id,description,review_remarks,created_at").eq("report_id",data.id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1);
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
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Complaint information</p>
            <p className="mt-4 max-w-3xl leading-7 text-slate-700">{data.description}</p>
            <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div><dt className="text-xs font-bold text-slate-400">Category</dt><dd className="mt-1 font-semibold text-slate-800">{category?.name ?? "-"}</dd></div>
              <div><dt className="text-xs font-bold text-slate-400">Ward</dt><dd className="mt-1 font-semibold text-slate-800">{ward?.name ?? "-"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Address</dt><dd className="mt-1 font-semibold text-slate-800">{data.address}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Map point</dt><dd className="mt-1 font-semibold text-slate-800">{data.latitude}, {data.longitude}</dd></div>
            </dl>
            <div className="mt-5">
              <ReportLocationMap latitude={Number(data.latitude)} longitude={Number(data.longitude)} />
            </div>
          </section>
          <section className="surface rounded-2xl p-5 sm:p-6">
            <h2 className="font-bold text-slate-950">Original photographs</h2>
            <div className="mt-4"><ReportImageGallery media={media}/></div>
          </section>
          {resolutions?.[0] && (
            <section className="surface rounded-2xl p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Latest resolution submission</p>
              <p className="mt-3 leading-7 text-slate-700">{resolutions[0].description}</p>
              {resolutions[0].review_remarks && <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{resolutions[0].review_remarks}</p>}
            </section>
          )}
        </div>
        <aside className="surface h-fit rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Review workspace</p>
          <dl className="mt-4 grid gap-3 border-b border-slate-100 pb-5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Status</dt><dd className="font-bold text-slate-800">{data.status}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Priority</dt><dd className="font-bold text-slate-800">{data.priority}</dd></div>
          </dl>
          <AdminReportActions reportId={data.id} status={data.status} resolutionId={resolutions?.[0]?.id}/>
        </aside>
      </div>
    </main>
  );
}
