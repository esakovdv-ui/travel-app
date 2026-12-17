import { useEffect, useRef, useState, type ReactNode } from 'react';
import { loadYandexMaps, type Coordinates, type YandexMap } from '@/lib/yandex-maps';
import type { Offer } from './putesha-inline';
import s from './hotels.module.css';

type Props = {
  offers: Offer[];
  points: Record<number, Coordinates>;
  current: number;
  select: (i: number) => void;
  render: (i: number) => ReactNode;
};

export default function ResultsMap({ offers, points, current, select, render }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const selected = useRef(current);
  const handler = useRef(select);
  const update = useRef<() => void>(() => {});
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const indices = Object.keys(points).map(Number);
  handler.current = select;
  useEffect(() => {
    selected.current = current;
    update.current();
  }, [current]);
  useEffect(() => {
    const el = host.current!;
    const strip = rail.current!;
    const ids = Object.keys(points).map(Number);
    const slide = (i: number) => {
      const item = strip.children[ids.indexOf(i)] as HTMLElement;
      if (item) strip.scrollLeft = item.offsetLeft;
    };
    slide(selected.current);
    let stopped = false;
    let instance: YandexMap | undefined;
    let observer: ResizeObserver | undefined;
    const key = process.env.NEXT_PUBLIC_YANDEX_MAPS_KEY;
    if (!key) {
      fail(true);
      return;
    }
    const started = Date.now();
    loadYandexMaps(key)
      .catch(async (error) => {
        if (stopped || Date.now() - started > 5000) throw error;
        await new Promise((resolve) => setTimeout(resolve, 600));
        if (stopped) throw error;
        return loadYandexMaps(key);
      })
      .then((api) => {
        if (stopped) return;
        const coords = Object.values(points);
        const map = new api.Map(el, { center: coords[0], zoom: 14, controls: ['zoomControl'] });
        instance = map;
        map.behaviors.disable('scrollZoom');
        const lat = coords.map((c) => c[0]),
          lon = coords.map((c) => c[1]);
        if (coords.some(([a, b]) => a !== lat[0] || b !== lon[0])) {
          map.setBounds(
            [
              [Math.min(...lat), Math.min(...lon)],
              [Math.max(...lat), Math.max(...lon)],
            ],
            { zoomMargin: 50, checkZoomRange: true },
          );
        }
        const project = (i: number) => {
          const [x, y] = map.options.get('projection').toGlobalPixels(points[i], map.getZoom());
          const [cx, cy] = map.getGlobalPixelCenter();
          return [x - cx + el.clientWidth / 2, y - cy + el.clientHeight / 2];
        };
        const draw = () => {
          if (stopped) return;
          map.geoObjects.removeAll();
          const taken: number[][] = [];
          for (const i of [selected.current, ...ids.filter((n) => n !== selected.current)]) {
            const [x, y] = project(i);
            const active = selected.current === i;
            const price = Number(offers[i].price).toLocaleString('ru-RU') + ' ₽';
            const width = Math.max(80, price.length * 8 + 16);
            let offset: [number, number] | undefined;
            for (const [dx, dy] of [
              [0, 0],
              [0, -38],
              [0, 38],
              [width + 4, 0],
              [-width - 4, 0],
              [0, 76],
              [0, -76],
              [-width - 4, -38],
              [width + 4, -38],
              [-width - 4, 38],
              [width + 4, 38],
              [-width - 4, -76],
              [width + 4, -76],
            ]) {
              const left = Math.round(Math.max(4, Math.min(x + dx - width / 2, el.clientWidth - width - 4)));
              const top = Math.round(Math.max(4, Math.min(el.clientHeight - 68, y + dy - 16)));
              if (
                top < 3 ||
                top + 32 > el.clientHeight - 25 ||
                x < 0 ||
                x > el.clientWidth ||
                y < 0 ||
                y > el.clientHeight
              )
                continue;
              if (
                taken.some(([a, b, w]) => left < a + w + 3 && left + width > a - 3 && Math.abs(top - b) < 36)
              )
                continue;
              taken.push([left, top, width]);
              offset = [Math.round(left - x), Math.round(top - y)];
              break;
            }
            const [left, top] = offset ?? [-7, -7];
            const w = offset ? width : 14,
              h = offset ? 32 : 14;
            const dx = left + w / 2,
              dy = top + h / 2;
            const line =
              Math.hypot(dx, dy) > 18
                ? `<i style="position:absolute;left:0;top:0;width:${Math.hypot(dx, dy)}px;height:2px;background:#243244;transform-origin:0 0;transform:rotate(${Math.atan2(dy, dx)}rad)"></i><i style="position:absolute;left:-4px;top:-4px;width:8px;height:8px;border-radius:50%;background:#243244"></i>`
                : '';
            const marker = new api.Placemark(
              points[i],
              { iconContent: price, hintContent: '' },
              {
                iconLayout: api.templateLayoutFactory.createClass(
                  `${line}<span class="${s.pin} ${active ? s.active : ''}" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px">${offset ? '$[properties.iconContent]' : ''}</span>`,
                ),
                iconShape: {
                  type: 'Rectangle',
                  coordinates: [
                    [left, top],
                    [left + w, top + h],
                  ],
                },
                zIndex: active ? 1000 : offset ? 100 : 10,
              },
            );
            marker.events.add('click', () => {
              slide(i);
              handler.current(i);
            });
            map.geoObjects.add(marker);
          }
        };
        update.current = () => {
          const [x, y] = project(selected.current);
          if (x < 38 || x > el.clientWidth - 38 || y < 24 || y > el.clientHeight - 44)
            map.setCenter(points[selected.current], map.getZoom());
          draw();
        };
        map.events.add('boundschange', draw);
        observer = new ResizeObserver(() => {
          map.container.fitToViewport();
          draw();
        });
        observer.observe(el);
        draw();
      })
      .catch(() => {
        if (!stopped) fail(true);
      });
    return () => {
      stopped = true;
      observer?.disconnect();
      update.current = () => {};
      instance?.destroy();
    };
  }, [points, offers, attempt]);
  return (
    <>
      <div hidden={failed} className={s.map} ref={host} aria-label="Яндекс Карты" />
      {failed && (
        <div className={s.empty}>
          <p>Яндекс Карты не загрузились. Отели доступны в списке.</p>
          <button
            onClick={() => {
              fail(false);
              retry((n) => n + 1);
            }}
          >
            Повторить
          </button>
        </div>
      )}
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
