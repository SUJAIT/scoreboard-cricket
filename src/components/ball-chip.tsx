'use client';
import type { BallLabel, BallTone } from '@/lib/types';
import { cn } from '@/lib/utils';
import { CricketBall } from './cricket-ball';

/** Ball (green), wide (orange), no ball (red) as in the spec; boundary gold, bye blue, wicket dark with red ring. */
export const toneColor: Record<BallTone, string> = {
  dot: 'hsl(var(--ok) / 0.55)',
  runs: 'hsl(var(--ok))',
  boundary: 'hsl(var(--gold))',
  wide: 'hsl(var(--wide))',
  noball: 'hsl(var(--noball))',
  bye: 'hsl(var(--bye))',
  wicket: 'hsl(224 55% 10%)',
};

export function BallChip({ ball, size = 40 }: { ball: Pick<BallLabel, 'label' | 'tone'>; size?: number }) {
  const dark = ball.tone === 'boundary';
  return (
    <span
      className={cn('relative inline-grid shrink-0 place-items-center', ball.tone === 'wicket' && 'rounded-full ring-2 ring-noball')}
      style={{ width: size, height: size }}
      title={ball.label}
    >
      <CricketBall size={size} color={toneColor[ball.tone]} className="absolute inset-0" />
      <span
        className={cn('num relative text-[15px] font-bold leading-none drop-shadow-sm', dark ? 'text-[hsl(224_60%_8%)]' : 'text-white')}
        style={{ fontSize: Math.round(size * 0.4) }}
      >
        {ball.label}
      </span>
    </span>
  );
}

export function OverStrip({ balls, size = 40 }: { balls: BallLabel[]; size?: number }) {
  if (balls.length === 0) {
    return <p className="text-sm text-muted-foreground">New over. No balls bowled yet.</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {balls.map((b) => (
        <BallChip key={b.seq} ball={b} size={size} />
      ))}
    </div>
  );
}
