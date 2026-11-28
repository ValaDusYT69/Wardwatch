"use client";
import { MapContainer,Marker,TileLayer } from "react-leaflet"; import "leaflet/dist/leaflet.css";
export function ReportLocationViewer({latitude,longitude}:{latitude:number;longitude:number}){const point={lat:latitude,lng:longitude};return <div className="h-72 overflow-hidden rounded border"><MapContainer center={point} zoom={15} className="h-full w-full"><TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><Marker position={point}/></MapContainer></div>}
export const AdminReportMap=ReportLocationViewer; export const AuthorityTaskMap=ReportLocationViewer;
