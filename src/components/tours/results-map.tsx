'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { hasCoordinates, type HotelData } from './hotel-card';
import type { WlSearchContext } from '@/lib/wl-link';
import styles from '@/app/(public)/tours/tours.module.css';

const HotelMap = dynamic(() => import('./hotel-map').then(m => m.HotelMap), { ssr: false });

interface Props {
  hotels: HotelData[];
  hoveredId: string | null;
  wlBaseUrl: string;
  wl?: WlSearchContext;
  focus: { hotel: HotelData } | null;
  onClose: () => void;
}

export function ResultsMap({ focus, onClose, ...props }: Props) {
  const [compact, setCompact] = useState<boolean>();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1024px)');
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const target = focus && props.hotels.includes(focus.hotel) ? focus : null;
  useEffect(() => {
    if (!compact || !target || !dialog.current) return;
    const element = dialog.current;
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      element.close();
    };
  }, [compact, target]);

  if (compact === undefined || !props.hotels.some(hasCoordinates)) return null;
  if (!compact) return (
    <div className={styles.mapPanel}>
      <HotelMap {...props} focus={target} />
    </div>
  );
  if (!target) return null;
  return (
    <dialog ref={dialog} className={styles.mapDialog} onClose={event => { if (!event.currentTarget.open) onClose(); }} aria-label="Отель на карте">
      <div className={styles.mapHeading}>
        <strong>{target.hotel.hotel.name}</strong>
        <button type="button" onClick={() => dialog.current?.close()}>Закрыть</button>
      </div>
      <div className={styles.mapBody}>
        <HotelMap {...props} hotels={[target.hotel]} hoveredId={target.hotel.tour_id} />
      </div>
    </dialog>
  );
}
