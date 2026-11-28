"use client";
/* eslint-disable @next/next/no-img-element */
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MEDIA_BUCKET, safeImageName, validateInitialImages } from "@/lib/media";
const LocationPicker=dynamic(()=>import("@/components/maps/report-location-picker").then(m=>m.ReportLocationPicker),{ssr:false,loading:()=> <div className="h-72 animate-pulse rounded bg-slate-100"/>}); type Item={id:string;name:string};
export function ReportForm() {
  const [categories,setCategories]=useState<Item[]>([]);
  const [wards,setWards]=useState<Item[]>([]);
  const [error,setError]=useState<string>();
  const [point,setPoint]=useState({lat:23.8103,lng:90.4125});
  const [submitting,setSubmitting]=useState(false);
  const [uploadProgress,setUploadProgress]=useState("");
  const [selectedFiles,setSelectedFiles]=useState<File[]>([]);
  const [previews,setPreviews]=useState<Record<string,string>>({});
  const previewUrls=useRef<Map<File,string>>(new Map());
  const uploadedFiles=useRef<Set<File>>(new Set());
  const router=useRouter();

  useEffect(()=>{
    const db=createClient();
    void Promise.all([
      db.from("categories").select("id,name").order("name"),
      db.from("wards").select("id,name").order("name"),
    ]).then(([c,w])=>{
      setCategories(c.data??[]);
      setWards(w.data??[]);
    });
  },[]);

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
  }, []);

  function addFiles(files: File[]) {
    setError(undefined);
    const combined=[...selectedFiles,...files];
    try {
      validateInitialImages(combined);
      files.forEach((file) => {
        if (!previewUrls.current.has(file)) previewUrls.current.set(file, URL.createObjectURL(file));
      });
      const nextPreviews: Record<string,string> = {};
      combined.forEach((file, index) => {
        const url = previewUrls.current.get(file);
        if (url) nextPreviews[`${file.name}-${file.size}-${index}`] = url;
      });
      setPreviews(nextPreviews);
      setSelectedFiles(combined);
    } catch (validationError) {
      setError(validationError instanceof Error ? validationError.message : "The selected images are invalid.");
    }
  }

  function removeFile(index:number) {
    const removed=selectedFiles[index];
    if(removed){
      const url=previewUrls.current.get(removed);
      if(url) URL.revokeObjectURL(url);
      previewUrls.current.delete(removed);
    }
    const remaining=selectedFiles.filter((_, fileIndex) => fileIndex !== index);
    const nextPreviews: Record<string,string> = {};
    remaining.forEach((file, remainingIndex) => {
      const url=previewUrls.current.get(file);
      if(url) nextPreviews[`${file.name}-${file.size}-${remainingIndex}`]=url;
    });
    setPreviews(nextPreviews);
    setSelectedFiles(remaining);
  }

  async function submit(form:FormData) {
    if(submitting)return;
    setError(undefined);
    try {
      validateInitialImages(selectedFiles);
    } catch (validationError) {
      setError(validationError instanceof Error ? validationError.message : "Select incident photographs.");
      return;
    }
    setSubmitting(true);
    const body=Object.fromEntries(form);
    const result=await fetch("/api/reports",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...body,latitude:point.lat,longitude:point.lng})});
    const json=await result.json();
    if(!result.ok){setError(json.error??"Could not submit report");setSubmitting(false);return;}

    const reportId=json.data.id;
    if(!reportId){
      setError("The report was not created. No photographs were uploaded.");
      setSubmitting(false);
      return;
    }
    const db=createClient();
    const {data:{user}}=await db.auth.getUser();
    if(!user){setError("Submission could not be completed because your session expired. Sign in and try again.");setSubmitting(false);return;}

    const failed:string[]=[];
    let uploadedCount=0;
    for(let i=0;i<selectedFiles.length;i++){
      const file=selectedFiles[i];
      if(uploadedFiles.current.has(file)){
        uploadedCount+=1;
        continue;
      }
      try{
        setUploadProgress(`Uploading image ${i+1} of ${selectedFiles.length}`);
        const path=`${reportId}/${user.id}/${safeImageName(file)}`;
        const {error:uploadError}=await db.storage.from(MEDIA_BUCKET).upload(path,file,{contentType:file.type,upsert:false});
        if(uploadError)throw uploadError;
        const {error:metadataError}=await db.from("report_media").insert({report_id:reportId,storage_path:path,kind:"INITIAL",uploaded_by:user.id});
        if(metadataError){await db.storage.from(MEDIA_BUCKET).remove([path]);throw metadataError;}
        uploadedFiles.current.add(file);
        uploadedCount+=1;
      }catch{
        failed.push(file.name);
      }
    }
    if(failed.length){
      setUploadProgress("");
      setError(`Submission incomplete. ${failed.join(", ")} could not be uploaded. No submission confirmation will be shown until every photograph succeeds.`);
      setSubmitting(false);
      return;
    }
    if(uploadedCount !== selectedFiles.length){
      setError("Submission incomplete. Not every photograph was uploaded.");
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
    setUploadProgress("Report and photographs submitted successfully.");
    router.push(`/citizen/reports/${reportId}`);
  }

  return <form action={submit} className="grid max-w-4xl gap-6">
    <section className="grid gap-4 rounded-2xl border border-slate-200 p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Issue details</p>
      <label className="grid gap-2 text-sm font-bold text-slate-700">Problem title<input required name="title" minLength={5} maxLength={140} placeholder="Briefly describe the issue" className="h-12 rounded-xl border border-slate-200 px-4 font-normal"/></label>
      <label className="grid gap-2 text-sm font-bold text-slate-700">Description<textarea required name="description" minLength={20} maxLength={4000} placeholder="Describe the problem, impact and useful context" className="min-h-32 rounded-xl border border-slate-200 p-4 font-normal"/></label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm font-bold text-slate-700">Category<select required name="categoryId" className="h-12 rounded-xl border border-slate-200 px-4 font-normal"><option value="">Select category</option>{categories.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label className="grid gap-2 text-sm font-bold text-slate-700">Ward<select required name="wardId" className="h-12 rounded-xl border border-slate-200 px-4 font-normal"><option value="">Select ward</option>{wards.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_180px]">
        <label className="grid gap-2 text-sm font-bold text-slate-700">Address<input required name="address" minLength={5} maxLength={500} placeholder="Street, landmark or nearby location" className="h-12 rounded-xl border border-slate-200 px-4 font-normal"/></label>
        <label className="grid gap-2 text-sm font-bold text-slate-700">Priority<select name="severity" className="h-12 rounded-xl border border-slate-200 px-4 font-normal"><option value="NORMAL">Normal</option><option value="LOW">Low</option><option value="HIGH">High</option><option value="CRITICAL">Critical</option></select></label>
      </div>
    </section>
    <section className="grid gap-4 rounded-2xl border border-slate-200 p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Location and evidence</p>
      <LocationPicker value={point} onChange={setPoint}/>
      <p className="text-sm text-slate-600">Selected location: {point.lat.toFixed(6)}, {point.lng.toFixed(6)}</p>
      <label className="grid gap-2 text-sm font-bold text-slate-700">Initial photographs
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => addFiles(Array.from(event.target.files ?? []))} className="block rounded-xl border border-dashed border-slate-300 p-4 text-sm font-normal"/>
      </label>
      {selectedFiles.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {selectedFiles.map((file, index) => {
            const key = `${file.name}-${file.size}-${index}`;
            return (
              <article className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50" key={key}>
                <img src={previews[key]} alt={`Selected incident photograph ${index + 1}`} className="h-40 w-full object-cover" />
                <div className="flex items-center justify-between gap-3 p-3">
                  <p className="min-w-0 truncate text-xs font-semibold text-slate-700">{file.name}</p>
                  <button type="button" onClick={() => removeFile(index)} className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-red-700">Remove</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
    {uploadProgress&&<p role="status" className="rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-700">{uploadProgress}</p>}
    <button disabled={submitting} className="primary-button w-fit disabled:cursor-not-allowed disabled:opacity-60">{submitting?"Submitting...":"Submit report"}</button>
    {error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
  </form>;
}
