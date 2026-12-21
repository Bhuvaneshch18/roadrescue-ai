import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useAppStore } from '../../store/useAppStore';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  kind: 'provider' | 'ev_charging' | 'fuel' | 'hospital' | 'police' | 'towing' | 'pickup' | 'live_provider';
  onSelect?: () => void;
}

const LIGHT_COLORS: Record<MapMarkerItem['kind'], string> = {
  provider: '#0F5570',
  ev_charging: '#1F5B99',
  fuel: '#8A5600',
  hospital: '#A8242C',
  police: '#414D5C',
  towing: '#B35418',
  pickup: '#268C64',
  live_provider: '#268C64',
};

const DARK_COLORS: Record<MapMarkerItem['kind'], string> = {
  provider: '#EBB24F',
  ev_charging: '#68A4DF',
  fuel: '#D69A3B',
  hospital: '#CF4F48',
  police: '#8FC1F0',
  towing: '#E07F45',
  pickup: '#4AA87C',
  live_provider: '#4AA87C',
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
  const theme = useAppStore((s) => s.theme);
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

    const colors = theme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
    const markerBorder = theme === 'dark' ? '#151412' : '#FBFCFE';
    const subInk = theme === 'dark' ? '#C2BBB0' : '#414D5C';
    const linkInk = theme === 'dark' ? '#EBB24F' : '#0F5570';

    if (route.length > 1) {
      L.polyline(route, { color: colors.ev_charging, weight: 4, opacity: 0.9 }).addTo(layer);
      const bounds = L.latLngBounds(route);
      map.fitBounds(bounds, { padding: [36, 36] });
    } else {
      map.setView(center, zoom, { animate: false });
    }

    markers.forEach((m) => {
      const color = colors[m.kind];
      const marker = L.circleMarker([m.lat, m.lng], {
        radius: m.kind === 'pickup' || m.kind === 'live_provider' ? 9 : 7,
        fillColor: color,
        color: markerBorder,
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
        `<div style="font-size:13px;line-height:1.4"><strong>${safeTitle}</strong>${safeSub ? `<div style="color:${subInk};margin-top:2px">${safeSub}</div>` : ''}<div style="margin-top:6px"><a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/directions?to=${safeLat},${safeLng}" style="color:${linkInk};text-decoration:none;font-weight:500">Directions</a></div></div>`
      );
      if (m.onSelect) marker.on('click', m.onSelect);
    });
  }, [center[0], center[1], zoom, markers, route, theme]);

  return (
    <div
      className="rr-map-tiles relative overflow-hidden rounded-[14px] border border-[var(--border-subtle)]"
      style={{ height }}
    >
      <div ref={containerRef} className="h-full w-full" aria-label="Interactive OpenStreetMap service map" />
      <div className="glass-depth pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-[8px] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-primary)]">
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--accent)]" />Provider</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--info)]" />EV Charger</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--danger)]" />Hospital</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--success)]" />Pickup</span>
      </div>
    </div>
  );
}
