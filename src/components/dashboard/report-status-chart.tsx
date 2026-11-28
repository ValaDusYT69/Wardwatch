"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function ReportStatusChart({data}:{data:Array<{name:string;count:number}>}){
  return <div className="h-80 rounded border bg-white p-4"><ResponsiveContainer width="100%" height="100%"><BarChart data={data}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="count" fill="#1d4ed8" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>;
}
