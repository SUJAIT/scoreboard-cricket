'use client';
import { useId } from 'react';

interface Props {
  size?: number;
  /** ball colour, any CSS colour */
  color?: string;
  className?: string;
}

/** Original cricket ball: leather body, shine, and the stitched seam. */
export function CricketBall({ size = 28, color = 'hsl(var(--ok))', className }: Props) {
  const id = useId().replace(/:/g, '');
  const seam = 'M9.2 5.4c3.3 3.1 5 6.5 5 10.6s-1.7 7.5-5 10.6';
  const seam2 = 'M22.8 5.4c-3.3 3.1-5 6.5-5 10.6s1.7 7.5 5 10.6';
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`s${id}`} cx="35%" cy="28%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill={color} />
      <circle cx="16" cy="16" r="15" fill={`url(#s${id})`} />
      <g fill="none" stroke="#fff" strokeOpacity="0.9" strokeLinecap="round">
        <path d={seam} strokeWidth="0.9" />
        <path d={seam2} strokeWidth="0.9" />
        <path d={seam} strokeWidth="1.5" strokeDasharray="0.9 2.1" transform="translate(-1.7 0)" />
        <path d={seam} strokeWidth="1.5" strokeDasharray="0.9 2.1" transform="translate(1.7 0)" />
        <path d={seam2} strokeWidth="1.5" strokeDasharray="0.9 2.1" transform="translate(-1.7 0)" />
        <path d={seam2} strokeWidth="1.5" strokeDasharray="0.9 2.1" transform="translate(1.7 0)" />
      </g>
    </svg>
  );
}
