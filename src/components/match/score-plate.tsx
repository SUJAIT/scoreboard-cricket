import type { MatchSnapshot } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { plural } from '@/lib/format';

const ordinal = (n: number) => (n === 1 ? '1st' : '2nd');

/** The scoreboard: big condensed numerals, the one memorable element of the app. */
export function ScorePlate({ match }: { match: MatchSnapshot }) {
  const live = match.live;
  const finished = match.status === 'completed' || match.status === 'abandoned';
  if (!live) {
    return (
      <section className="rounded-2xl bg-plate p-5 text-plate-foreground ring-1 ring-gold/25">
        <div className="num text-3xl font-bold uppercase">{match.teams.A.name} <span className="text-white/50">vs</span> {match.teams.B.name}</div>
        <p className="mt-1 text-sm text-white/70">{match.overs} overs a side</p>
      </section>
    );
  }
  return (
    <section className="rounded-2xl bg-plate p-5 text-plate-foreground ring-1 ring-gold/25" aria-live="polite">
      <div className="flex items-center justify-between gap-2 text-sm text-white/75">
        <span className="truncate font-medium">{live.battingTeamName}, {ordinal(live.inningsNo)} innings</span>
        {match.status === 'live' && <Badge variant="live" className="shrink-0 bg-noball/25 text-white"><span className="size-1.5 rounded-full bg-noball" style={{ animation: 'pulse-dot 1.6s infinite' }} />Live</Badge>}
        {match.status === 'innings_break' && <Badge variant="gold" className="shrink-0">Innings break</Badge>}
        {finished && <Badge variant="gold" className="shrink-0">{match.status === 'abandoned' ? 'Abandoned' : 'Final'}</Badge>}
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div className="num text-[4.5rem] font-bold leading-[0.9]">{live.runs}<span className="text-white/45">/{live.wickets}</span></div>
        <div className="pb-1 text-right text-sm text-white/75">
          <div><span className="num text-xl font-semibold text-white">{live.overs}</span> / {match.overs} ov</div>
          <div>Run rate <span className="num text-base font-semibold text-white">{live.runRate.toFixed(2)}</span></div>
        </div>
      </div>
      {live.target !== null && match.status !== 'innings_break' && (
        <p className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-sm text-white">
          {live.runsNeeded === 0
            ? 'Target reached'
            : <>Need <b className="num text-base text-plate-foreground">{live.runsNeeded}</b> to win from <b className="num text-base text-plate-foreground">{plural(live.ballsLeft, 'ball')}</b>{live.requiredRate !== null && <> · needs {live.requiredRate.toFixed(2)} an over</>}</>}
        </p>
      )}
      {live.target === null && live.projected !== null && match.status === 'live' && (
        <p className="mt-3 text-sm text-white/70">At this rate: {live.projected} runs</p>
      )}
      {match.result.text && <p className="mt-3 text-base font-semibold text-plate-foreground">{match.result.text}</p>}
    </section>
  );
}
