import { useEffect, useRef, useState } from 'react';
import { requestChat } from './chat-api';
import styles from './putesha-inline.module.css';

const labels = {
  analyze: 'Разбираю запрос',
  destination: 'Уточняю направление',
  search: 'Ищу варианты поездки',
  flights: 'Проверяю прямые рейсы',
  faq: 'Сверяюсь со справочником',
  compose: 'Готовлю ответ',
};

function ParticleSphere() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const scale = Math.min(3, devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(52 * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const points = Array.from({ length: 800 }, (_, n) => {
      const v = n / 400 - 1;
      return { v, u: Math.sqrt(1 - v * v), angle: n * 2.39996323 };
    });
    let frame = 0;
    let last = -Infinity;
    let visible = true;
    function draw(now: number) {
      if (!ctx) return;
      if (!reduce.matches) frame = requestAnimationFrame(draw);
      if (now - last < 1000 / 30) return;
      last = now;
      const phase = now * Math.PI / 4500;
      ctx.clearRect(0, 0, 52, 52);
      for (const { v, u, angle } of points) {
        const a = angle + phase * 2;
        const theta = 3 * v + phase * 3;
        const radius = 18 + 2.2 * Math.sin(3 * a + theta * 2) + 1.2 * Math.cos(7 * v - phase * 4);
        const x = u * Math.cos(a);
        const z = u * Math.sin(a);
        const depth = z * .86 - v * .51;
        const light = .5 + .5 * Math.cos(theta + 3 * x + depth * 2);
        ctx.globalAlpha = .38 + .32 * depth + .28 * light;
        ctx.fillStyle = light > .81 ? '#ebfeff' : light > .42 ? '#89eaff' : '#8b9bff';
        ctx.beginPath();
        ctx.arc(26 + radius * x, 26 + radius * (v * .86 + z * .51), .34 + .31 * light + .15 * depth, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    const sync = () => {
      cancelAnimationFrame(frame);
      last = -Infinity;
      if (visible && !document.hidden) draw(reduce.matches ? 900 : performance.now());
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener('change', sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduce.removeEventListener('change', sync);
    };
  }, []);
  return <canvas className={styles.sphere} ref={ref} aria-hidden="true" />;
}

export function TurnProgress({ requestId }: { requestId: string }) {
  const [label, setLabel] = useState('Жду ответа');
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let disposed = false;
    async function poll() {
      if (!document.hidden) {
        try {
          const result = await requestChat({ action: 'progress', requestId }, { timeoutMs: 3500 });
          const stage = result?.stage;
          if (!disposed) setLabel(typeof stage === 'string' && Object.hasOwn(labels, stage)
            ? labels[stage as keyof typeof labels] : 'Жду ответа');
        } catch {
          if (!disposed) setLabel('Жду ответа');
        }
      }
      if (!disposed) timer = setTimeout(poll, 1200);
    }
    timer = setTimeout(poll, 320);
    return () => { disposed = true; clearTimeout(timer); };
  }, [requestId]);
  return <div className={styles.progress} role="status" aria-atomic="true">
    <ParticleSphere />
    <span key={label}>{label}</span>
  </div>;
}
