'use client';

import { useEffect, useRef, useState } from 'react';
import { drawPlanetFrame } from './draw-planet';
import styles from './preloader.module.css';

export function Preloader({ show }: { show?: boolean } = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hidden, setHidden] = useState(false);
  const [mounted, setMounted] = useState(true);

  // Управляемый режим: скрываем когда show становится false
  useEffect(() => {
    if (show === false) {
      setHidden(true);
      const t = setTimeout(() => setMounted(false), 600);
      return () => clearTimeout(t);
    }
    if (show === true) {
      setMounted(true);
      // небольшая задержка чтобы mounted=true успел применится до сброса hidden
      requestAnimationFrame(() => setHidden(false));
    }
  }, [show]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let t = 0;
    let raf: number;

    function frame() {
      ctx!.clearRect(0, 0, 200, 160);
      drawPlanetFrame(ctx!, t);
      t += 0.028;
      raf = requestAnimationFrame(frame);
    }

    frame();

    // Авто-скрытие только в неуправляемом режиме (show не передан)
    const hideTimer   = show === undefined ? setTimeout(() => setHidden(true),   1600) : undefined;
    const unmountTimer = show === undefined ? setTimeout(() => setMounted(false), 2200) : undefined;

    return () => {
      cancelAnimationFrame(raf);
      if (hideTimer)    clearTimeout(hideTimer);
      if (unmountTimer) clearTimeout(unmountTimer);
    };
  }, [mounted, show]);

  if (!mounted) return null;

  return (
    <div className={`${styles.overlay} ${hidden ? styles.overlayHidden : ''}`}>
      <canvas ref={canvasRef} width={200} height={160} />
    </div>
  );
}
