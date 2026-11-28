"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReopenButton({reportId}:{reportId:string}) {
  const [remarks,setRemarks]=useState("");
  const [message,setMessage]=useState<string>();
  const router=useRouter();
  async function submit(){
    const response=await fetch(`/api/reports/${reportId}/reopen`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({remarks})});
    const json=await response.json();
    if(response.ok){setMessage("Reopening request submitted.");router.refresh();}
    else setMessage(json.error??"Could not submit reopening request.");
  }
  return (
    <div className="surface grid max-w-xl gap-3 rounded-2xl p-5">
      <h2 className="font-bold text-slate-950">Request reopening</h2>
      <textarea value={remarks} onChange={e=>setRemarks(e.target.value)} minLength={3} placeholder="Explain why the issue remains unresolved" className="min-h-24 rounded-xl border border-slate-200 p-3 text-sm"/>
      <button disabled={remarks.trim().length<3} onClick={() => { if (window.confirm("Submit this reopening request for administrative review?")) void submit(); }} className="primary-button disabled:cursor-not-allowed disabled:opacity-50">Submit reopening request</button>
      {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
    </div>
  );
}
