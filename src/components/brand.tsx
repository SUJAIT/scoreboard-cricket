'use client';
import { CricketBall } from './cricket-ball';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-full bg-plate ring-1 ring-gold/40">
        <CricketBall size={22} color="hsl(var(--noball))" />
      </span>
      <div className="leading-none">
        <div className="num text-xl font-bold uppercase tracking-wide">Score Board</div>
        {!compact && <div className="mt-0.5 text-[11px] font-medium text-muted-foreground">by Fajr United</div>}
      </div>
    </div>
  );
}
