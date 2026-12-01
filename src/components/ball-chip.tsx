'use client';
import type { BallLabel, BallTone } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Ball (green), wide (orange), no ball (red) as in the spec; boundary gold, bye blue, wicket white with a red ring. */
export const toneColor: Record<BallTone, string> = {
  dot: 'hsl(var(--secondary))',
  runs: 'hsl(var(--ok))',
  boundary: 'hsl(var(--gold))',
  wide: 'hsl(var(--wide))',
  noball: 'hsl(var(--noball))',
  bye: 'hsl(var(--bye))',
  wicket: '#ffffff',
};

const TEXT: Record<BallTone, string> = {
  dot: 'text-foreground ring-2 ring-ok',
  runs: 'text-white dark:text-[hsl(224_60%_8%)]',
  boundary: 'text-[hsl(224_60%_8%)]',
  wide: 'text-white dark:text-[hsl(224_60%_8%)]',
  noball: 'text-white dark:text-[hsl(224_60%_8%)]',
  bye: 'text-white dark:text-[hsl(224_60%_8%)]',
  wicket: 'text-[hsl(224_60%_8%)] ring-[3px] ring-noball',
};

const runsText = (n: number) => `${n} ${n === 1 ? 'run' : 'runs'}`;

/** Plain words for a ball, so anyone watching understands it without learning the short codes. */
export function describeBall(b: Pick<BallLabel, 'label' | 'tone' | 'totalRuns'>): { title: string; sub: string } {
  const t = b.totalRuns;
  switch (b.tone) {
    case 'dot': return { title: 'Dot ball', sub: 'no run' };
    case 'runs': return { title: 'Runs', sub: runsText(t) };
    case 'boundary': return { title: t === 6 ? 'SIX' : 'FOUR', sub: runsText(t) };
    case 'wide': return { title: 'Wide', sub: runsText(t) };
    case 'noball': return { title: 'No ball', sub: runsText(t) };
    case 'bye': return { title: b.label.endsWith('Lb') ? 'Leg bye' : 'Bye', sub: runsText(t) };
    case 'wicket': return { title: 'WICKET', sub: t > 0 ? runsText(t) : 'out' };
  }
}

/** One ball: a big clear value in a coloured circle, with its meaning written underneath. */
export function BallChip({ ball, size = 44 }: { ball: Pick<BallLabel, 'label' | 'tone' | 'totalRuns'>; size?: number }) {
  const d = describeBall(ball);
  return (
    <div className="flex flex-col items-center gap-1 text-center" style={{ width: Math.max(size + 10, 54) }} aria-label={`${d.title}, ${d.sub}`}>
      <span
        className={cn('num grid shrink-0 place-items-center rounded-full font-bold leading-none shadow-sm', TEXT[ball.tone])}
        style={{ width: size, height: size, backgroundColor: toneColor[ball.tone], fontSize: Math.round(size * 0.42) }}
      >
        {ball.label}
      </span>
      <span className="text-[11px] font-semibold leading-none text-foreground">{d.title}</span>
      <span className="text-[10px] leading-none text-muted-foreground">{d.sub}</span>
    </div>
  );
}

export function OverStrip({ balls, size = 44 }: { balls: Pick<BallLabel, 'seq' | 'label' | 'tone' | 'totalRuns'>[]; size?: number }) {
  if (balls.length === 0) {
    return <p className="text-sm text-muted-foreground">New over. No balls bowled yet.</p>;
  }
  return (
    <div className="flex flex-wrap gap-x-2 gap-y-3">
      {balls.map((b) => (
        <BallChip key={b.seq} ball={b} size={size} />
      ))}
    </div>
  );
}
