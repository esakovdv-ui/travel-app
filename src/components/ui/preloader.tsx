'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { drawPlanetFrame } from './draw-planet';
import styles from './preloader.module.css';

const finalMessage = 'Поиск продолжается';

function WaitingOrbit() {
  const arc = useId();
  const [message, setMessage] = useState('');
  useEffect(() => {
    const timers = [
      setTimeout(() => setMessage('Ещё немного…'), 30_000),
      setTimeout(() => setMessage('Собираем варианты'), 36_000),
      setTimeout(() => setMessage(finalMessage), 42_000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div role="status" className={styles.status}>
      {message && (
        <svg className={styles.orbit} viewBox="0 0 240 240" aria-hidden="true">
          <defs>
            <path id={arc} d="M 33 120 A 87 87 0 0 1 207 120" />
          </defs>
          <path d="M 33 120 A 87 87 0 0 0 207 120" stroke="white" opacity=".54"
            strokeWidth="2" strokeDasharray="0.5 8" strokeLinecap="round" fill="none" />
          <g className={styles.dot}>
            <circle cx="120" cy="207" r="4" fill="#ffce28" />
          </g>
          <text key={message} className={message === finalMessage ? styles.caption + ' ' + styles.last : styles.caption} textAnchor="middle">
            <textPath href={`#${arc}`} startOffset="50%">{message}</textPath>
          </text>
        </svg>
      )}
      <span className={styles.srOnly}>{message}</span>
    </div>
  );
}

export function Preloader({ show, searchKey }: { show?: boolean; searchKey?: string } = {}) {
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
      const id = requestAnimationFrame(() => setHidden(false));
      return () => cancelAnimationFrame(id);
    }
  }, [show]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    let raf: number;

    function frame(time: number) {
      ctx!.clearRect(0, 0, 200, 160);
      drawPlanetFrame(ctx!, motion.matches ? 0 : (time - start) * 0.00168);
      if (!motion.matches) raf = requestAnimationFrame(frame);
    }

    const reset = () => {
      cancelAnimationFrame(raf);
      frame(performance.now());
    };
    motion.addEventListener('change', reset);
    reset();

    // Авто-скрытие только в неуправляемом режиме (show не передан)
    const hideTimer   = show === undefined ? setTimeout(() => setHidden(true),   1600) : undefined;
    const unmountTimer = show === undefined ? setTimeout(() => setMounted(false), 2200) : undefined;

    return () => {
      cancelAnimationFrame(raf);
      motion.removeEventListener('change', reset);
      if (hideTimer)    clearTimeout(hideTimer);
      if (unmountTimer) clearTimeout(unmountTimer);
    };
  }, [mounted, show]);

  if (!mounted) return null;

  return (
    <div className={`${styles.overlay} ${hidden ? styles.overlayHidden : ''}`}>
      {show && <WaitingOrbit key={searchKey} />}
      <canvas aria-hidden="true" ref={canvasRef} width={200} height={160} />
    </div>
  );
}
