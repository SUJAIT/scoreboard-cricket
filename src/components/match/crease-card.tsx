import type { BatterLine, LiveState } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

function BatterRow({ b, strike }: { b: BatterLine; strike: boolean }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold', strike ? 'bg-gold text-[hsl(224_60%_8%)]' : 'bg-muted text-muted-foreground')} title={strike ? 'On strike' : 'Non-striker'}>
        {strike ? 'S' : 'N'}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{b.name}</div>
        <div className="text-xs text-muted-foreground">{b.fours} fours · {b.sixes} sixes · SR {b.strikeRate.toFixed(1)}</div>
      </div>
      <div className="num text-right text-2xl font-bold leading-none">{b.runs}<span className="ml-1 text-sm font-medium text-muted-foreground">({b.balls})</span></div>
    </div>
  );
}

/** Both batsmen at the crease and the bowler, as on the scoreboard. */
export function CreaseCard({ live }: { live: LiveState }) {
  return (
    <Card className="divide-y px-4">
      {live.striker ? <BatterRow b={live.striker} strike /> : <p className="py-3 text-sm text-muted-foreground">Waiting for a new batsman.</p>}
      {live.nonStriker && <BatterRow b={live.nonStriker} strike={false} />}
      <div className="flex items-center justify-between gap-3 py-2.5">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">Bowling</div>
          <div className="truncate font-semibold">{live.bowler?.name ?? 'New bowler needed'}</div>
        </div>
        {live.bowler && (
          <div className="num text-right text-lg font-semibold">
            {live.bowler.overs}-{live.bowler.maidens}-{live.bowler.runs}-{live.bowler.wickets}
            <div className="text-xs font-medium text-muted-foreground">overs-maidens-runs-wickets</div>
          </div>
        )}
      </div>
      {live.partnership.balls > 0 && (
        <div className="py-2 text-xs text-muted-foreground">Partnership {live.partnership.runs} runs from {live.partnership.balls} balls</div>
      )}
    </Card>
  );
}
