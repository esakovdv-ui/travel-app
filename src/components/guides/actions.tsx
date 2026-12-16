'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { guideGoal, type GuideSelection } from '@/lib/guide-search';
import type { ThematicRowHotels } from '@/lib/thematic-rows';
import { buildWlHotelUrl, wlBaseUrl } from '@/lib/wl-link';
import s from './guide.module.css';

export function SelectTrip({ country, city, children }: GuideSelection & { children: ReactNode }) {
  const params = new URLSearchParams();
  if (country) params.set('toCountry', country);
  if (city) params.set('toCity', city);
  return <a className={s.action} href={country ? '/tours?' + params : '/tours'}
    onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      window.dispatchEvent(new CustomEvent<GuideSelection>('guide-select', { detail: { country, city } }));
      guideGoal('guide_select', location.pathname);
    }}>{children}</a>;
}

export function Offers({ row, label }: { row: string; label: string }) {
  const [results, setResults] = useState<ThematicRowHotels>();
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/thematic-rows/' + encodeURIComponent(row), { signal: controller.signal })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.hotels?.length) setResults(data); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [row]);
  const hotels = results?.hotels.filter(h => h.min_price > 0 && h.hotel.link && h.min_price_nights > 0).slice(0, 3);
  if (!hotels?.length) return null;
  return <div className={s.offers}>
    <p>{label}. Цены из последнего поиска могут измениться. Проверьте даты и состав тура перед бронированием.</p>
    <div className={s.grid}>{hotels.map(h => {
      const date = Object.entries(h.dates ?? {}).sort((a, b) => a[1] - b[1])[0]?.[0];
      const departure = date && /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? new Date(date + 'T12:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
      const url = buildWlHotelUrl(wlBaseUrl(), { link: h.hotel.link, minPrice: h.min_price, nights: h.min_price_nights, dates: h.dates }, results?.wl);
      return <a key={h.tour_id || h.hotel.link} className={s.card} href={url} rel="sponsored"
        onClick={() => guideGoal('guide_offer', location.pathname)}>
        {h.hotel.images?.[0]?.x500 && <img loading="lazy" src={h.hotel.images[0].x500} alt="" />}
        <div><h3>{h.hotel.name}</h3><p>{h.hotel.region_name}</p><p>{departure && 'Вылет ' + departure + ' · '}Ночей {h.min_price_nights}</p>
          <strong>от {h.min_price.toLocaleString('ru-RU')} ₽</strong></div>
      </a>;
    })}</div>
  </div>;
}
