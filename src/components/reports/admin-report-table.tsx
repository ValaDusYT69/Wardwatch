"use client";

import Link from "next/link";
import { Filter, Search } from "lucide-react";
import { useMemo, useState } from "react";

type ReportRow = {
  id: string;
  reference_number: string;
  title: string;
  status: string;
  priority: string;
  created_at: string;
  category: { name: string } | { name: string }[] | null;
  ward: { name: string } | { name: string }[] | null;
};

export function AdminReportTable({ data }: { data: ReportRow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return data.filter((report) => {
      const matchesStatus = status === "ALL" || report.status === status;
      const category = Array.isArray(report.category) ? report.category[0]?.name : report.category?.name;
      const ward = Array.isArray(report.ward) ? report.ward[0]?.name : report.ward?.name;
      const haystack = `${report.title} ${report.reference_number} ${category ?? ""} ${ward ?? ""}`.toLowerCase();
      return matchesStatus && (!normalized || haystack.includes(normalized));
    });
  }, [data, query, status]);

  const statuses = useMemo(() => ["ALL", ...Array.from(new Set(data.map((report) => report.status)))], [data]);

  return (
    <div className="surface overflow-hidden rounded-2xl">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search reports" placeholder="Search reports..." className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm" />
        </div>
        <div className="relative">
          <Filter className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter reports by status" className="h-11 rounded-xl border border-slate-200 pl-9 pr-8 text-sm font-semibold text-slate-700">
            {statuses.map((item) => <option value={item} key={item}>{item === "ALL" ? "All statuses" : item}</option>)}
          </select>
        </div>
        <span className="ml-auto text-xs font-bold uppercase tracking-wider text-slate-400">{filtered.length} records</span>
      </div>
      {filtered.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-5 py-3">Report</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Priority</th><th className="px-5 py-3">Submitted</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((report) => {
                const category = Array.isArray(report.category) ? report.category[0] : report.category;
                const ward = Array.isArray(report.ward) ? report.ward[0] : report.ward;
                return (
                  <tr className="hover:bg-slate-50" key={report.id}>
                    <td className="px-5 py-4"><Link className="font-bold text-slate-950 hover:text-indigo-700" href={`/admin/reports/${report.id}`}>{report.title}</Link><p className="mt-1 text-xs text-slate-500">{report.reference_number} · {ward?.name ?? "Ward unavailable"}</p></td>
                    <td className="px-4 py-4 text-slate-600">{category?.name ?? "-"}</td>
                    <td className="px-4 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{report.status}</span></td>
                    <td className="px-4 py-4"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">{report.priority}</span></td>
                    <td className="px-5 py-4 text-slate-500">{new Date(report.created_at).toLocaleDateString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-5 py-16 text-center"><p className="font-bold text-slate-900">No matching reports</p><p className="mt-2 text-sm text-slate-500">Adjust your search or status filter.</p></div>
      )}
    </div>
  );
}
