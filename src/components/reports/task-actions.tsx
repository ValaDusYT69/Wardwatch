"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MEDIA_BUCKET, safeImageName, validateImage } from "@/lib/media";

export function TaskActions({assignmentId,status,reportId}:{assignmentId:string;status:string;reportId:string}) {
  const [message,setMessage]=useState<string>();
  const [description,setDescription]=useState("");
  const [beforeFiles,setBeforeFiles]=useState<File[]>([]);
  const [afterFiles,setAfterFiles]=useState<File[]>([]);
  const [submitting,setSubmitting]=useState(false);
  const router=useRouter();

  async function call(action:"accept"|"start"){
    setSubmitting(true);
    const response=await fetch(`/api/assignments/${assignmentId}/${action}`,{method:"POST"});
    const json=await response.json();
    setMessage(response.ok?`${action==="accept"?"Assignment accepted":"Work started"}.`:json.error??"Action failed");
    if(response.ok)router.refresh();
    setSubmitting(false);
  }

  async function submitResolution(){
    setSubmitting(true);setMessage(undefined);
    try{
      const db=createClient();
      const {data:{user}}=await db.auth.getUser();
      if(!user)throw new Error("Sign in to submit resolution evidence.");
      for(const [kind,files] of [["BEFORE",beforeFiles],["AFTER",afterFiles]] as const){
        for(const file of files){
          validateImage(file);
          const path=`${reportId}/${user.id}/${safeImageName(file)}`;
          const {error}=await db.storage.from(MEDIA_BUCKET).upload(path,file,{contentType:file.type,upsert:false});
          if(error)throw error;
          const {error:metadataError}=await db.from("report_media").insert({report_id:reportId,storage_path:path,kind,uploaded_by:user.id});
          if(metadataError){await db.storage.from(MEDIA_BUCKET).remove([path]);throw metadataError;}
        }
      }
      const response=await fetch("/api/resolutions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({assignmentId,description})});
      const json=await response.json();
      if(!response.ok)throw new Error(json.error??"Resolution submission failed.");
      setMessage("Resolution evidence submitted.");
      router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"Resolution submission failed.");}
    finally{setSubmitting(false);}
  }

  return <div className="mt-5 grid max-w-2xl gap-3">
    <div className="flex gap-3">
      {status==="ASSIGNED"&&<button disabled={submitting} className="primary-button disabled:opacity-60" onClick={()=>void call("accept")}>{submitting?"Processing...":"Accept assignment"}</button>}
      {status==="ACCEPTED"&&<button disabled={submitting} className="primary-button disabled:opacity-60" onClick={()=>void call("start")}>{submitting?"Processing...":"Start work"}</button>}
    </div>
    {(status==="IN_PROGRESS"||status==="REVISION_REQUESTED")&&<div className="grid gap-3 rounded border bg-white p-4">
      <textarea value={description} onChange={e=>setDescription(e.target.value)} minLength={20} maxLength={4000} placeholder="Describe the completed work" className="min-h-28 rounded border p-3"/>
      <label className="text-sm font-medium">Before-work photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>setBeforeFiles(Array.from(e.target.files??[]))} className="mt-1 block rounded border p-2"/></label>
      <label className="text-sm font-medium">After-work photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>setAfterFiles(Array.from(e.target.files??[]))} className="mt-1 block rounded border p-2"/></label>
      <button disabled={submitting||description.trim().length<20} onClick={()=>void submitResolution()} className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-60">{submitting?"Submitting...":"Submit resolution evidence"}</button>
    </div>}
    {message&&<p role="status" className="text-sm">{message}</p>}
  </div>;
}
