import Link from "next/link";
import { ArrowRight, Camera, MapPin, ShieldCheck, Wrench } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";

const categories = [
  ["Potholes", "Road damage and potholes", Wrench],
  ["Garbage", "Waste collection and dumping", Camera],
  ["Streetlights", "Broken public lighting", ShieldCheck],
  ["Drainage", "Blocked or damaged drainage", MapPin],
] as const;

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_20%,rgba(79,70,229,.14),transparent_28%),radial-gradient(circle_at_10%_80%,rgba(14,165,164,.10),transparent_24%)]" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.08fr_.92fr] lg:py-24">
            <div className="max-w-3xl">
              <p className="mb-5 inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-indigo-700">
                Transparent civic action
              </p>
              <h1 className="text-balance text-5xl font-bold leading-[1.05] tracking-tight text-slate-950 sm:text-6xl">
                Report local issues. <span className="text-indigo-600">See action unfold.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
                Connect with your community and civic teams through one accountable, location-aware reporting workflow.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link className="primary-button" href="/register">
                  Report an issue
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link className="secondary-button" href="/about">How WardWatch works</Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-5 text-sm font-semibold text-slate-600">
                <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-emerald-600" /> Role-protected workflow</span>
                <span className="flex items-center gap-2"><MapPin className="size-4 text-indigo-600" /> Location-based reports</span>
              </div>
            </div>
            <div className="relative">
              <div className="surface rounded-[28px] p-5 sm:p-7">
                <div className="overflow-hidden rounded-2xl bg-slate-950 p-5 text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">Community map</span>
                    <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-bold text-emerald-300">Live view</span>
                  </div>
                  <div className="relative mt-5 h-56 overflow-hidden rounded-xl bg-[linear-gradient(135deg,#1d2939_25%,#344054_25%,#344054_50%,#1d2939_50%,#1d2939_75%,#344054_75%)] bg-[length:44px_44px]">
                    <div className="absolute left-[18%] top-[42%] grid size-10 place-items-center rounded-full border-4 border-white bg-indigo-500 shadow-xl"><MapPin className="size-5" /></div>
                    <div className="absolute right-[22%] top-[20%] grid size-8 place-items-center rounded-full border-4 border-white bg-amber-500 shadow-xl"><Wrench className="size-4" /></div>
                    <div className="absolute bottom-[18%] right-[38%] grid size-8 place-items-center rounded-full border-4 border-white bg-emerald-500 shadow-xl"><ShieldCheck className="size-4" /></div>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {[
                    ["Submitted", "Captured", "bg-slate-100 text-slate-700"],
                    ["In review", "Verified", "bg-indigo-50 text-indigo-700"],
                    ["Resolved", "Closed", "bg-emerald-50 text-emerald-700"],
                  ].map(([label, detail, style]) => (
                    <div className="rounded-xl border border-slate-100 p-3" key={label}>
                      <p className="text-xs text-slate-500">{label}</p>
                      <p className={`mt-2 w-fit rounded-full px-2 py-1 text-xs font-bold ${style}`}>{detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.12em] text-indigo-600">A clear process</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Every report has a visible path forward.</h2>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {[
                ["01", "Submit evidence", "Add a precise location, description and photographs."],
                ["02", "Administrative review", "The right department and authority verify and receive the report."],
                ["03", "Resolution and proof", "Assigned teams document progress and submit resolution evidence."],
              ].map(([number, title, copy]) => (
                <article className="surface rounded-2xl p-6" key={number}>
                  <span className="text-sm font-bold text-indigo-600">{number}</span>
                  <h3 className="mt-5 text-xl font-bold text-slate-950">{title}</h3>
                  <p className="mt-3 leading-7 text-slate-600">{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="categories" className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.12em] text-teal-700">Common categories</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Report what needs attention.</h2>
            </div>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map(([name, description, Icon]) => (
              <article className="surface group rounded-2xl p-5" key={name}>
                <span className="grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-700">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-bold text-slate-950">{name}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-slate-500 sm:px-8">
          <span className="flex items-center gap-2 font-bold text-slate-900"><ShieldCheck className="size-4 text-indigo-600" /> WardWatch</span>
          <span>Transparent civic issue resolution.</span>
        </div>
      </footer>
    </>
  );
}
