'use client';

import { useEffect, useRef, useState } from 'react';
import { BuildingsIcon } from '@/components/icons';
import type { HotelData } from './hotel-card';
import styles from './hotel-photo.module.css';

const RETRY_DELAY_MS = 800;

interface Props {
  hotel: HotelData['hotel'];
  className: string;
  loading?: 'lazy' | 'eager';
}

export function HotelPhoto({ hotel, ...props }: Props) {
  const sources = [...new Set(hotel.images?.flatMap(image =>
    [image.webp_x620, image.x500].filter((url): url is string => !!url?.trim())
  ))];
  // The map can reuse the same popup when another hotel is selected.
  return <Photo key={JSON.stringify(sources)} sources={sources} alt={hotel.name} {...props} />;
}

function Photo({ sources, alt, className, loading = 'lazy' }: Omit<Props, 'hotel'> & {
  sources: string[];
  alt: string;
}) {
  const [index, setIndex] = useState(0);
  const [retried, setRetried] = useState(false);
  const photo = useRef<HTMLImageElement>(null);
  const src = sources[index];
  const waiting = !src && sources.length > 0 && !retried;

  // Exhaust the alternatives first so a working JPEG never waits for a retry.
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => {
      setRetried(true);
      setIndex(0);
    }, RETRY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  useEffect(() => {
    // A server-rendered image can fail before React attaches onError.
    const image = photo.current;
    if (image?.complete && !image.naturalWidth) setIndex(index + 1);
  }, [src, index]);

  if (waiting) return <div className={className} aria-busy="true" />;

  if (!src) {
    return (
      <div className={`${className} ${styles.placeholder}`}>
        <BuildingsIcon size={34} aria-hidden="true" />
        Фото недоступно
      </div>
    );
  }

  return (
    <img key={src} ref={photo} alt={alt} className={className} src={src}
      loading={loading} decoding="async" onError={() => setIndex(index + 1)} />
  );
}
