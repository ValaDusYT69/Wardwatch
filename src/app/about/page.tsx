import { ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";

export default function About() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
        <div className="surface rounded-3xl p-7 sm:p-10">
          <span className="grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-700"><ShieldCheck className="size-6" /></span>
          <p className="mt-6 text-sm font-bold uppercase tracking-[0.12em] text-indigo-600">Accountable civic action</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">A transparent connection between communities and civic teams.</h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-600">
            WardWatch provides a structured reporting experience from citizen submission through administrative review, authority assignment, work evidence, resolution and reopening decisions.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              ["For citizens", "Submit issues with locations and evidence, then follow progress."],
              ["For administrators", "Verify reports, assign accountable authorities and review resolutions."],
              ["For authorities", "Accept assignments, document work and submit evidence for review."],
            ].map(([title, copy]) => (
              <article className="rounded-2xl border border-slate-200 bg-slate-50 p-5" key={title}>
                <h2 className="font-bold text-slate-950">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
