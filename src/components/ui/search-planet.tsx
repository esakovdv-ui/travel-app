'use client';

import { useEffect, useRef } from 'react';

// Compact version of the yellow planet in Preloader, without the page overlay.
export function SearchPlanet() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const period = 3600;
    const tau = 2 * Math.PI;
    const start = performance.now();
    let frame = 0;

    const draw = (time: number) => {
      const phase = motion.matches ? 0 : (time - start) * tau / period;
      ctx.setTransform(3, 0, 0, 3, 210, 114);
      ctx.clearRect(-70, -38, 140, 76);
      ctx.save();
      ctx.rotate(-0.25);

      const track = (from: number) => {
        ctx.beginPath();
        ctx.ellipse(0, 0, 51, 14, 0, from, from + Math.PI);
        ctx.strokeStyle = from ? '#c1cde0' : '#17347766';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      };
      const satellite = (angle: number, color: string) => {
        const depth = Math.sin(angle);
        const scale = 0.88 + 0.15 * depth;
        ctx.save();
        ctx.translate(51 * Math.cos(angle), 14 * depth);
        ctx.rotate(0.35 * Math.cos(angle));
        ctx.scale(scale, scale);
        ctx.fillStyle = '#172d61';
        ctx.fillRect(-6, -0.8, 12, 1.6);
        for (const x of [-10, 4]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(x, -3.4, 6, 6.8, 1.1);
          ctx.fill();
          ctx.fillStyle = '#ffffff88';
          ctx.fillRect(x + 2.6, -3.4, 0.8, 6.8);
        }
        ctx.fillStyle = '#192c59';
        ctx.beginPath();
        ctx.roundRect(-3, -4.5, 6, 9, 1.6);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-1.5, -2.7, 3, 2.2);
        ctx.restore();
      };

      const red = phase + 0.32;
      const blue = red + Math.PI;
      track(Math.PI);
      if (Math.sin(red) < 0) satellite(red, '#e8272a');
      else satellite(blue, '#1b4fbf');

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, tau);
      const sun = ctx.createRadialGradient(-8, -11, 0, 0, 0, 26);
      sun.addColorStop(0, '#ffdc54');
      sun.addColorStop(0.7, '#ffc400');
      sun.addColorStop(1, '#f5a500');
      ctx.fillStyle = sun;
      ctx.fill();
      ctx.clip();
      // The two ribbons echo the Motrip mark.
      ctx.fillStyle = '#1b4fbf';
      ctx.fillRect(-26, -8, 36, 6);
      ctx.fillStyle = '#d42b2b';
      ctx.rotate(0.32);
      ctx.fillRect(1, 0, 25, 6);
      ctx.restore();

      track(0);
      if (Math.sin(red) >= 0) satellite(red, '#e8272a');
      else satellite(blue, '#1b4fbf');
      ctx.restore();
      if (!motion.matches) frame = requestAnimationFrame(draw);
    };
    const reset = () => {
      cancelAnimationFrame(frame);
      draw(performance.now());
    };
    motion.addEventListener('change', reset);
    reset();
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', reset);
    };
  }, []);
  return <canvas aria-hidden="true" ref={ref} width={420} height={228} style={{width:140, height:76}} />;
}
