import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <nav className="mx-auto flex min-h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-slate-950">
          <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <span>WardWatch</span>
        </Link>
        <div className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
          <Link className="hover:text-slate-950" href="/">Home</Link>
          <Link className="hover:text-slate-950" href="/about">About</Link>
          <Link className="hover:text-slate-950" href="/#how-it-works">How it works</Link>
          <Link className="hover:text-slate-950" href="/#categories">Categories</Link>
        </div>
        <div className="flex items-center gap-2">
          <Link className="hidden rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 sm:block" href="/login">
            Sign in
          </Link>
          <Link className="primary-button min-h-10 px-4 py-2 text-sm" href="/register">
            Report an issue
          </Link>
        </div>
      </nav>
    </header>
  );
}
