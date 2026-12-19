import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  kind: 'provider' | 'ev_charging' | 'fuel' | 'hospital' | 'police' | 'towing' | 'pickup' | 'live_provider';
  onSelect?: () => void;
}

const COLOR_BY_KIND: Record<MapMarkerItem['kind'], string> = {
  provider: '#f5a524',
  ev_charging: '#56a2f5',
  fuel: '#d9a441',
  hospital: '#d9383e',
  police: '#7da1d4',
  towing: '#f58224',
  pickup: '#24b881',
  live_provider: '#24b881',
};

export function ServiceMap({
  center = [12.9716, 77.5946],
  zoom = 12,
  markers = [],
  route = [],
  height = 420,
  onPickLocation,
}: {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  route?: Array<[number, number]>;
  height?: number;
  onPickLocation?: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { center, zoom, scrollWheelZoom: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    if (onPickLocation) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickLocation(e.latlng.lat, e.latlng.lng);
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    if (route.length > 1) {
      L.polyline(route, { color: '#56a2f5', weight: 4, opacity: 0.9 }).addTo(layer);
      const bounds = L.latLngBounds(route);
      map.fitBounds(bounds, { padding: [36, 36] });
    } else {
      map.setView(center, zoom, { animate: false });
    }

    markers.forEach((m) => {
      const color = COLOR_BY_KIND[m.kind];
      const marker = L.circleMarker([m.lat, m.lng], {
        radius: m.kind === 'pickup' || m.kind === 'live_provider' ? 9 : 7,
        fillColor: color,
        color: '#0c0e11',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95,
      }).addTo(layer);

      const esc = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      const safeTitle = esc(m.title);
      const safeSub = esc(m.subtitle ?? '');
      const safeLat = Number.isFinite(m.lat) ? m.lat : 0;
      const safeLng = Number.isFinite(m.lng) ? m.lng : 0;
      marker.bindPopup(
        `<div style="font-size:13px;line-height:1.4"><strong>${safeTitle}</strong>${safeSub ? `<div style="color:#b0b8c4;margin-top:2px">${safeSub}</div>` : ''}<div style="margin-top:6px"><a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/directions?to=${safeLat},${safeLng}" style="color:#f5a524;text-decoration:none">Directions</a></div></div>`
      );
      if (m.onSelect) marker.on('click', m.onSelect);
    });
  }, [center[0], center[1], zoom, markers, route]);

  return (
    <div
      className="rr-dark-tiles relative overflow-hidden rounded-[14px] border border-[var(--border-subtle)]"
      style={{ height }}
    >
      <div ref={containerRef} className="h-full w-full" aria-label="Interactive OpenStreetMap service map" />
      <div className="glass-depth pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-[8px] px-2.5 py-1.5 text-[11px] text-[#d2d8e0]">
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#f5a524]" />Provider</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#56a2f5]" />EV Charger</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#d9383e]" />Hospital</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#24b881]" />Pickup</span>
      </div>
    </div>
  );
}
