"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function NotificationActions(){
  const [message,setMessage]=useState<string>();
  const router=useRouter();
  async function markAll(){
    setMessage(undefined);
    const response=await fetch("/api/notifications/read-all",{method:"POST"});
    const json=await response.json();
    if(response.ok){setMessage("All notifications marked as read.");router.refresh();}
    else setMessage(json.error??"Could not update notifications.");
  }
  return <div><button onClick={()=>void markAll()} className="secondary-button min-h-10 px-3 py-2 text-sm">Mark all as read</button>{message&&<p role="status" className="mt-2 text-sm text-slate-600">{message}</p>}</div>;
}
