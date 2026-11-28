"use client";

import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

function Clicker({
  value,
  onChange,
}: {
  value: { lat: number; lng: number };
  onChange: (value: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click(event) {
      onChange({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });

  return (
    <Marker
      position={value}
      draggable
      eventHandlers={{
        dragend(event) {
          const marker = event.target;
          const position = marker.getLatLng();
          onChange({ lat: position.lat, lng: position.lng });
        },
      }}
    />
  );
}

export function ReportLocationPicker({
  value,
  onChange,
}: {
  value: { lat: number; lng: number };
  onChange: (value: { lat: number; lng: number }) => void;
}) {
  return (
    <div className="h-72 overflow-hidden rounded-xl border border-slate-200">
      <MapContainer center={value} zoom={14} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Clicker value={value} onChange={onChange} />
      </MapContainer>
    </div>
  );
}
