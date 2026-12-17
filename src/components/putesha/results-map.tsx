import { useEffect, useRef, type ReactNode } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Offer } from './putesha-inline';
import s from './hotels.module.css';

type Props = {
  offers: Offer[];
  points: Record<number, [number, number]>;
  current: number;
  select: (i: number) => void;
  render: (i: number) => ReactNode;
};

export default function ResultsMap({ offers, points, current, select, render }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const indices = Object.keys(points).map(Number);
  const initial = useRef(current);
  const handler = useRef(select);
  handler.current = select;
  useEffect(() => {
    const el = host.current!;
    const m = L.map(el, { zoomControl: false, attributionControl: false });
    map.current = m;
    const strip = rail.current!;
    const index = Object.keys(points).indexOf(String(initial.current));
    if (index >= 0) strip.scrollLeft = (strip.children[index] as HTMLElement).offsetLeft;
    L.control.attribution({ prefix: false }).addTo(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
    }).addTo(m);
    m.fitBounds(Object.values(points), { padding: [60, 54], maxZoom: 16 });
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(el);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, [points]);
  useEffect(() => {
    const m = map.current!;
    const layer = L.layerGroup().addTo(m);
    const choose = (i: number) => {
      handler.current(i);
      const strip = rail.current!;
      const item = strip.children[Object.keys(points).indexOf(String(i))] as HTMLElement;
      strip.scrollLeft = item.offsetLeft;
    };
    const draw = () => {
      layer.clearLayers();
      const bounds: L.Bounds[] = [];
      const size = m.getSize();
      for (const i of [
        current,
        ...Object.keys(points)
          .map(Number)
          .filter((n) => n !== current),
      ]) {
        const p = m.latLngToContainerPoint(points[i]);
        if (p.x < 0 || p.y < 0 || p.x > size.x || p.y > size.y) continue;
        const label = Number(offers[i].price).toLocaleString('ru-RU') + ' ₽';
        const w = Math.max(86, label.length * 9 + 16);
        let x = Math.max(4, Math.min(p.x - w / 2, size.x - w - 4));
        let y = p.y - 41;
        let placed = false;
        for (const dy of [-41, 6, -82, 47, -123, 88]) {
          for (const dx of [0, -w - 5, w + 5]) {
            const a = Math.max(4, Math.min(p.x - w / 2 + dx, size.x - w - 4)),
              b = p.y + dy;
            const rect = L.bounds([a - 2, b - 2], [a + w + 2, b + 38]);
            if (b < 2 || b + 36 > size.y - 18 || bounds.some((r) => r.intersects(rect))) continue;
            x = a;
            y = b;
            placed = true;
            bounds.push(rect);
            break;
          }
          if (placed) break;
        }
        const color = current === i ? '#181c24' : '#606675';
        if (placed)
          L.polyline([points[i], m.containerPointToLatLng([x + w / 2, y + 18])], {
            color,
            weight: 1.5,
            interactive: false,
          }).addTo(layer);
        L.circleMarker(points[i], {
          color: '#fff',
          weight: 1.5,
          fillColor: color,
          fillOpacity: 1,
          radius: placed ? 4 : 8,
        })
          .on('click', () => choose(i))
          .addTo(layer);
        if (placed)
          L.marker(points[i], {
            title: offers[i].name,
            icon: L.divIcon({
              className: s.pin + (current === i ? ' ' + s.active : ''),
              html: label,
              iconSize: [w, 36],
              iconAnchor: [p.x - x, p.y - y],
            }),
          })
            .on('click', () => choose(i))
            .addTo(layer);
      }
    };
    m.panInside(points[current], { padding: [52, 54], animate: false });
    draw();
    m.on('moveend resize', draw);
    return () => {
      m.off('moveend resize', draw);
      layer.remove();
    };
  }, [points, current, offers]);
  return (
    <>
      <div className={s.map} ref={host} />
      <div
        className={s.rail}
        ref={rail}
        onScroll={(e) => {
          const strip = e.currentTarget;
          const i = indices[Math.round(strip.scrollLeft / strip.children[0].getBoundingClientRect().width)];
          if (i !== undefined && i !== current) handler.current(i);
        }}
      >
        {indices.map((i) => (
          <div key={i}>{render(i)}</div>
        ))}
      </div>
    </>
  );
}
