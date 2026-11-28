"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoaderCircle } from "lucide-react";

export function DepartmentForm() {
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();

  async function submit(form: FormData) {
    setSubmitting(true);
    setMessage("");
    const response = await fetch("/api/departments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: String(form.get("name") || ""),
        description: String(form.get("description") || "") || undefined,
      }),
    });
    const json = await response.json();
    if (response.ok) {
      setMessage("Department added.");
      router.refresh();
    } else {
      setMessage(json.error ?? "Could not add department.");
    }
    setSubmitting(false);
  }

  return (
    <details className="surface rounded-2xl">
      <summary className="cursor-pointer list-none px-5 py-4 font-bold text-slate-900">Add department</summary>
      <form action={submit} className="grid gap-3 border-t border-slate-100 p-5">
        <label className="grid gap-2 text-sm font-bold text-slate-700">Department name<input name="name" required minLength={2} maxLength={120} className="h-11 rounded-xl border border-slate-200 px-3 font-normal"/></label>
        <label className="grid gap-2 text-sm font-bold text-slate-700">Description<textarea name="description" maxLength={1000} className="min-h-20 rounded-xl border border-slate-200 p-3 font-normal"/></label>
        <button disabled={submitting} className="primary-button w-fit disabled:opacity-60">{submitting&&<LoaderCircle className="size-4 animate-spin"/>}{submitting?"Adding...":"Add department"}</button>
        {message&&<p role="status" className="text-sm text-slate-600">{message}</p>}
      </form>
    </details>
  );
}
