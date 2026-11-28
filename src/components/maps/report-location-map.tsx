"use client";

import dynamic from "next/dynamic";

const ReportLocationViewer = dynamic(
  () => import("@/components/maps/report-location-viewer").then((module) => module.ReportLocationViewer),
  {
    ssr: false,
    loading: () => <div className="h-72 animate-pulse rounded-xl bg-slate-100" />,
  },
);

export function ReportLocationMap({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  return <ReportLocationViewer latitude={latitude} longitude={longitude} />;
}
