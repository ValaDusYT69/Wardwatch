"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AdminReportActions({reportId,status,resolutionId}:{reportId:string;status:string;resolutionId?:string}) {
  const [remarks,setRemarks]=useState("");
  const [authorityId,setAuthorityId]=useState("");
  const [departmentId,setDepartmentId]=useState("");
  const [authorities,setAuthorities]=useState<Array<{id:string;full_name:string|null;department_id:string|null}>>([]);
  const [departments,setDepartments]=useState<Array<{id:string;name:string}>>([]);
  const [message,setMessage]=useState<string>();
  const router=useRouter();

  async function loadOptions(){
    const [authorityResponse,departmentResponse]=await Promise.all([fetch("/api/authorities"),fetch("/api/departments")]);
    if(authorityResponse.ok)setAuthorities((await authorityResponse.json()).data??[]);
    if(departmentResponse.ok)setDepartments((await departmentResponse.json()).data??[]);
  }

  async function call(path:string,body?:object){
    setMessage(undefined);
    const response=await fetch(path,{method:"POST",headers:body?{"content-type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined});
    const json=await response.json();
    if(response.ok){setMessage("Action completed.");router.refresh();}
    else setMessage(json.error??"Action failed.");
  }

  return <div className="mt-6 grid max-w-2xl gap-3 rounded border bg-white p-5">
    <textarea value={remarks} onChange={e=>setRemarks(e.target.value)} placeholder="Review remarks" className="min-h-24 rounded border p-3"/>
    {status==="SUBMITTED"&&<button onClick={()=>void call(`/api/reports/${reportId}/start-review`)} className="w-fit rounded border px-4 py-2">Start review</button>}
    {(status==="SUBMITTED"||status==="UNDER_REVIEW")&&<div className="flex gap-2"><button onClick={()=>void call(`/api/reports/${reportId}/verify`,{remarks})} className="rounded bg-blue-700 px-4 py-2 text-white">Verify report</button><button onClick={()=>void call(`/api/reports/${reportId}/reject`,{remarks})} className="rounded border border-red-300 px-4 py-2 text-red-700">Reject report</button></div>}
    {status==="VERIFIED"&&<div className="grid gap-2" onFocus={()=>{if(!authorities.length)void loadOptions();}}>
      <select value={departmentId} onChange={e=>setDepartmentId(e.target.value)} className="rounded border p-3"><option value="">Select department</option>{departments.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select>
      <select value={authorityId} onChange={e=>setAuthorityId(e.target.value)} className="rounded border p-3"><option value="">Select authority</option>{authorities.filter(item=>!departmentId||item.department_id===departmentId).map(item=><option value={item.id} key={item.id}>{item.full_name||item.id}</option>)}</select>
      <button disabled={!authorityId||!departmentId} onClick={()=>void call(`/api/reports/${reportId}/assign`,{authorityId,departmentId,remarks})} className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50">Assign report</button>
    </div>}
    {status==="REOPEN_REQUESTED"&&<div className="flex gap-2"><button onClick={()=>void call(`/api/reports/${reportId}/approve-reopening`,{remarks})} className="rounded bg-blue-700 px-4 py-2 text-white">Approve reopening</button><button onClick={()=>void call(`/api/reports/${reportId}/reject-reopening`,{remarks})} className="rounded border border-red-300 px-4 py-2 text-red-700">Reject reopening</button></div>}
    {status==="RESOLUTION_SUBMITTED"&&resolutionId&&<div className="flex gap-2"><button onClick={()=>void call(`/api/resolutions/${resolutionId}/approve`)} className="rounded bg-green-700 px-4 py-2 text-white">Approve resolution</button><button onClick={()=>void call(`/api/resolutions/${resolutionId}/revision`,{remarks})} className="rounded border border-amber-400 px-4 py-2 text-amber-800">Request revision</button></div>}
    {message&&<p role="status" className="text-sm">{message}</p>}
  </div>;
}
