'use client';

import { useEffect, useRef } from 'react';
import { drawPlanetFrame } from './draw-planet';

const rx = 81;
const ry = 32;
const tilt = -0.29;

function drawSatellite(ctx: CanvasRenderingContext2D, angle: number, panel: string) {
  const depth = Math.sin(angle);
  const size = 0.94 + 0.15 * depth;
  ctx.save();
  ctx.translate(100, 80);
  ctx.rotate(tilt);
  ctx.translate(rx * Math.cos(angle), ry * depth);
  ctx.rotate(0.44 * Math.cos(angle));
  ctx.scale(size, size);
  ctx.globalAlpha = 0.91 + 0.09 * depth;
  ctx.fillStyle = '#162d59';
  ctx.fillRect(-7, -0.8, 14, 1.6);
  for (const x of [-12, 5]) {
    ctx.fillStyle = panel;
    ctx.beginPath();
    ctx.roundRect(x, -4, 7, 8, 1.2);
    ctx.fill();
    ctx.fillStyle = '#ffffff88';
    ctx.fillRect(x + 3, -4, 1, 8);
    ctx.fillRect(x, -0.45, 7, 0.9);
  }
  ctx.fillStyle = '#162d59';
  ctx.beginPath();
  ctx.roundRect(-3.5, -5, 7, 10, 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-2, -3, 4, 2.5);
  ctx.restore();
}

function drawOrbit(ctx: CanvasRenderingContext2D, t: number) {
  ctx.clearRect(0, 0, 200, 160);
  ctx.beginPath();
  ctx.ellipse(100, 80, rx, ry, tilt, 0, Math.PI * 2);
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = '#c9d4e6';
  ctx.stroke();

  const angle = t + 0.58;
  const redInFront = Math.sin(angle) >= 0;
  const red = () => drawSatellite(ctx, angle, '#d42b2b');
  const blue = () => drawSatellite(ctx, angle + Math.PI, '#1b4fbf');
  if (redInFront) blue(); else red();
  drawPlanetFrame(ctx, t);
  if (redInFront) red(); else blue();
}

export function SearchPlanet() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, -56);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    let frame = 0;
    const draw = (time: number) => {
      // Match the original 0.028 radians per frame at 60 Hz on any display.
      const t = motion.matches ? 0 : (time - start) * 0.028 * 60 / 1000;
      drawOrbit(ctx, t);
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
  return <canvas aria-hidden="true" ref={ref} width={400} height={208} style={{ width: 200, height: 104 }} />;
}
