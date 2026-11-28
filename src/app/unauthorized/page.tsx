import Link from "next/link";
import { ShieldX } from "lucide-react";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="surface w-full max-w-md rounded-3xl p-7 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-50 text-red-700"><ShieldX className="size-6" /></span>
        <h1 className="mt-5 text-3xl font-bold text-slate-950">Access unavailable</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">Your account is inactive or does not have permission to access this page.</p>
        <Link className="primary-button mt-6" href="/login">Return to sign in</Link>
      </div>
    </main>
  );
}
