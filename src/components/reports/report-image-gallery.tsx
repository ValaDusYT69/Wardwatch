"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MEDIA_BUCKET } from "@/lib/media";

type Media = { id: string; storage_path: string; kind: string };

export function ReportImageGallery({ media, kinds }: { media: Media[]; kinds?: string[] }) {
  const [urls,setUrls]=useState<Record<string,string>>({});
  const [error,setError]=useState<string>();

  useEffect(()=>{
    const db=createClient();
    let active=true;
    void Promise.all(media.map(async item=>{
      const {data,error}=await db.storage.from(MEDIA_BUCKET).createSignedUrl(item.storage_path,300);
      return {id:item.id,url:error?undefined:data?.signedUrl};
    })).then(rows=>{
      if(!active)return;
      const next:Record<string,string>={};
      rows.forEach(row=>{if(row.url)next[row.id]=row.url;});
      setUrls(next);
      if(rows.some(row=>!row.url))setError("Some images could not be authorized.");
    });
    return ()=>{active=false;};
  },[media]);

  const filtered=kinds?media.filter(item=>kinds.includes(item.kind)):media;
  if(!filtered.length)return <p className="text-sm text-slate-500">No images available.</p>;
  return <div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(item=><a key={item.id} href={urls[item.id]} target="_blank" rel="noreferrer" className="overflow-hidden rounded border bg-slate-100">    {urls[item.id]?<img src={urls[item.id]} alt={`${item.kind.toLowerCase()} report evidence`} className="h-48 w-full object-cover"/>:<div className="flex h-48 items-center justify-center text-sm text-slate-500">Loading secured image...</div>}</a>)}</div>{error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}</div>;
}
