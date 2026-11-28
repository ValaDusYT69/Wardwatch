"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";

export function ProfileForm({fullName,phone}:{fullName:string;phone:string}){
  const [message,setMessage]=useState<string>();
  const [submitting,setSubmitting]=useState(false);
  async function submit(form:FormData){
    setMessage(undefined);
    setSubmitting(true);
    const response=await fetch("/api/profile",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({fullName:String(form.get("fullName")||""),phone:String(form.get("phone")||"")})});
    const json=await response.json();
    setMessage(response.ok?"Profile updated.":json.error??"Could not update profile.");
    setSubmitting(false);
  }
  return <form action={submit} className="grid max-w-xl gap-5">
    <label className="grid gap-2 text-sm font-bold text-slate-700">Full name<input name="fullName" defaultValue={fullName} minLength={2} maxLength={120} required className="h-12 rounded-xl border border-slate-200 px-4 font-normal"/></label>
    <label className="grid gap-2 text-sm font-bold text-slate-700">Phone<input name="phone" defaultValue={phone} maxLength={30} className="h-12 rounded-xl border border-slate-200 px-4 font-normal"/></label>
    <button disabled={submitting} className="primary-button w-fit disabled:cursor-not-allowed disabled:opacity-60">{submitting&&<LoaderCircle className="size-4 animate-spin"/>}{submitting?"Saving...":"Save changes"}</button>
    {message&&<p role="status" className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</p>}
  </form>;
}
