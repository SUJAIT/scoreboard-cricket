'use client';
import { useId } from 'react';

interface Props {
  size?: number;
  /** ball colour, any CSS colour */
  color?: string;
  className?: string;
}

// one curved seam with stitches across it, like a real cricket ball seen from the side
const P0 = { x: 11, y: 2.5 };
const P1 = { x: 25, y: 16 };
const P2 = { x: 11, y: 29.5 };

const STITCHES = Array.from({ length: 9 }, (_, i) => {
  const t = 0.1 + i * 0.1;
  const u = 1 - t;
  const x = u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x;
  const y = u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y;
  const tx = 2 * u * (P1.x - P0.x) + 2 * t * (P2.x - P1.x);
  const ty = 2 * u * (P1.y - P0.y) + 2 * t * (P2.y - P1.y);
  const len = Math.hypot(tx, ty) || 1;
  const nx = -ty / len;
  const ny = tx / len;
  const r = 2.3;
  return `M${(x - nx * r).toFixed(2)} ${(y - ny * r).toFixed(2)}L${(x + nx * r).toFixed(2)} ${(y + ny * r).toFixed(2)}`;
}).join('');

/** Original cricket ball: leather body, soft shine, stitched seam. */
export function CricketBall({ size = 28, color = 'hsl(var(--ok))', className }: Props) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`s${id}`} cx="35%" cy="28%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill={color} />
      <circle cx="16" cy="16" r="15" fill={`url(#s${id})`} />
      <g fill="none" stroke="#fff" strokeOpacity="0.95" strokeLinecap="round">
        <path d={`M${P0.x} ${P0.y}Q${P1.x} ${P1.y} ${P2.x} ${P2.y}`} strokeWidth="1" />
        <path d={STITCHES} strokeWidth="0.9" />
      </g>
    </svg>
  );
}
