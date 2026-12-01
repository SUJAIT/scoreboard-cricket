'use client';
import { useState } from 'react';
import { CricketBall } from './cricket-ball';

/** Shows /public/logo.png (your Fajr United logo). Falls back to the ball icon if the file is missing. */
export function Brand({ compact = false }: { compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-plate ring-1 ring-gold/40">
        {failed ? (
          <CricketBall size={24} color="hsl(var(--noball))" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/logo.png" alt="Fajr United logo" width={40} height={40} className="size-full object-cover" onError={() => setFailed(true)} />
        )}
      </span>
      <div className="leading-none">
        <div className="num text-xl font-bold uppercase tracking-wide">Score Board</div>
        {!compact && <div className="mt-0.5 text-[11px] font-medium text-muted-foreground">by Fajr United</div>}
      </div>
    </div>
  );
}
