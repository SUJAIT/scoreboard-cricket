'use client';
import { useEffect, useRef, useState } from 'react';
import { Undo2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CricketBall } from '@/components/cricket-ball';
import { toneColor } from '@/components/ball-chip';
import { buzz } from '@/lib/haptics';
import type { BallInput, BallLabel, Extra, LiveState, Player } from '@/lib/types';
import { newClientId, cn } from '@/lib/utils';
import { allowedKinds, kindLabel, WicketDraft, WicketSheet } from './wicket-sheet';

const TYPES: { value: Extra; label: string; color: string; hint: string }[] = [
  { value: 'none', label: 'Ball', color: toneColor.runs, hint: 'Runs scored' },
  { value: 'wide', label: 'Wide', color: toneColor.wide, hint: 'Extra runs run (the wide itself adds 1)' },
  { value: 'noball', label: 'No ball', color: toneColor.noball, hint: 'Runs off the bat (the no ball adds 1)' },
  { value: 'bye', label: 'Bye', color: toneColor.bye, hint: 'Byes run' },
  { value: 'legbye', label: 'Leg bye', color: toneColor.bye, hint: 'Leg byes run' },
];
const RUNS = [0, 1, 2, 3, 4, 5, 6, 7];

interface Props {
  live: LiveState;
  lastBall: BallLabel | null;
  busy: boolean;
  offline: boolean;
  onSubmit: (body: BallInput, correcting: boolean) => Promise<boolean>;
  onUndo: () => void;
  onSwap: () => void;
  /** bowling team players, for the fielder dropdown in "Yes, add players" matches */
  fielders?: Player[];
  /** open straight in "correct the last ball" mode (used at the end of an over) */
  startCorrecting?: boolean;
  /** called when a correction is saved or cancelled */
  onCorrectionEnd?: () => void;
}

/** Spec: pick the ball type (ball green, wide orange, no ball red), pick the runs, submit. */
export function DeliveryPanel({ live, lastBall, busy, offline, onSubmit, onUndo, onSwap, fielders, startCorrecting, onCorrectionEnd }: Props) {
  const [extra, setExtra] = useState<Extra>('none');
  const [runs, setRuns] = useState<number | null>(null);
  const [boundary, setBoundary] = useState(true);
  const [wicket, setWicket] = useState<WicketDraft | null>(null);
  const [wicketOpen, setWicketOpen] = useState(false);
  const [correcting, setCorrecting] = useState(!!startCorrecting);
  const clientId = useRef<string | null>(null);

  // a changed choice is a new tap: it must not reuse the id of an unsent one
  const touch = () => { clientId.current = null; };

  const reset = () => {
    setExtra('none'); setRuns(null); setBoundary(true); setWicket(null); setCorrecting(false); clientId.current = null;
    onCorrectionEnd?.();
  };

  // after a wicket the next batsman is chosen on the next screen; keep the wicket valid when the type changes
  useEffect(() => {
    if (wicket && !allowedKinds(extra, live.freeHit).includes(wicket.kind)) setWicket(null);
  }, [extra, live.freeHit, wicket]);

  const type = TYPES.find((t) => t.value === extra)!;
  const extraPenalty = extra === 'wide' || extra === 'noball' ? 1 : 0;
  const total = (runs ?? 0) + extraPenalty;
  const canBoundary = (runs === 4 || runs === 6) && (extra === 'none' || extra === 'noball');
  const ready = runs !== null && !!live.striker;

  const submit = async () => {
    if (runs === null) return;
    if (!clientId.current) clientId.current = newClientId();
    const body: BallInput = {
      runs,
      extra,
      ...(canBoundary && !boundary ? { boundary: false } : {}),
      wicket: wicket ? { kind: wicket.kind, playerOut: wicket.playerOut, ...(wicket.fielder ? { fielder: wicket.fielder } : {}) } : null,
      clientId: clientId.current,
    };
    const ok = await onSubmit(body, correcting);
    if (ok) reset();
  };

  const summary = `${type.label}${runs === null ? '' : `, ${total} ${total === 1 ? 'run' : 'runs'}`}${wicket ? `, wicket` : ''}`;

  return (
    <div className="space-y-4">
      {correcting && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm">
          <span>Correcting the last ball{lastBall ? ` (${lastBall.label})` : ''}. Pick the right result.</span>
          <button onClick={reset} className="rounded-md p-1 hover:bg-accent" aria-label="Cancel correction"><X className="size-4" /></button>
        </div>
      )}

      {live.freeHit && (
        <div className="rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm font-semibold text-gold">Free hit. Only a run out can dismiss the batsman.</div>
      )}

      <div>
        <div className="mb-2 text-sm font-semibold">Ball type</div>
        <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Ball type">
          {TYPES.map((t) => (
            <button
              key={t.value}
              role="radio"
              aria-checked={extra === t.value}
              onClick={() => { setExtra(t.value); touch(); buzz('tap'); }}
              className={cn('flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[12px] font-semibold leading-tight transition-colors', extra === t.value ? 'border-transparent text-white' : 'bg-card text-muted-foreground hover:bg-accent')}
              style={extra === t.value ? { backgroundColor: t.color } : undefined}
            >
              <CricketBall size={22} color={extra === t.value ? 'rgba(255,255,255,0.28)' : t.color} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">Runs</span>
          <span className="text-right text-xs text-muted-foreground">{type.hint}</span>
        </div>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Runs">
          {RUNS.map((r) => (
            <button
              key={r}
              role="radio"
              aria-checked={runs === r}
              onClick={() => { setRuns(r); touch(); buzz('tap'); }}
              className={cn('num h-14 rounded-lg border text-3xl font-bold transition-colors', runs === r ? 'border-transparent text-white' : 'bg-card hover:bg-accent')}
              style={runs === r ? { backgroundColor: r === 4 || r === 6 ? toneColor.boundary : type.color, color: r === 4 || r === 6 ? 'hsl(224 60% 8%)' : undefined } : undefined}
            >
              {r}
            </button>
          ))}
        </div>
        {canBoundary && (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">The {runs} was</span>
            {[{ v: true, l: 'Hit to the boundary' }, { v: false, l: 'Run' }].map((o) => (
              <button key={String(o.v)} onClick={() => { setBoundary(o.v); touch(); }} aria-pressed={boundary === o.v} className={cn('rounded-full border px-3 py-1 font-semibold', boundary === o.v ? 'border-primary bg-primary/15 text-primary' : 'text-muted-foreground')}>
                {o.l}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button variant={wicket ? 'destructive' : 'outline'} className="flex-1" onClick={() => setWicketOpen(true)} disabled={!live.striker}>
          {wicket ? `Wicket: ${kindLabel(wicket.kind)}` : 'Wicket'}
        </Button>
        {wicket && (
          <Button variant="ghost" size="icon" aria-label="Remove wicket" onClick={() => { setWicket(null); touch(); }}><X /></Button>
        )}
      </div>

      {offline && (
        <p className="rounded-lg border border-noball/40 bg-noball/10 p-3 text-sm">
          Not saved yet: no connection. Your choice is kept. Tap Submit to try again; the ball will not be counted twice.
        </p>
      )}

      <div className="sticky bottom-0 z-20 -mx-4 border-t bg-background/95 px-4 pb-safe pt-3 backdrop-blur">
        <Button size="lg" className="w-full" disabled={!ready} loading={busy} onClick={() => void submit()}>
          {correcting ? 'Save correction' : 'Submit ball'}{runs !== null && <span className="font-medium opacity-80"> · {summary}</span>}
        </Button>
        <div className="mt-2 flex gap-2">
          <Button variant="ghost" size="sm" className="flex-1" disabled={busy || !lastBall} onClick={onUndo}><Undo2 /> Undo last</Button>
          <Button variant="ghost" size="sm" className="flex-1" disabled={busy || !lastBall || correcting} onClick={() => { setCorrecting(true); touch(); }}>Correct last</Button>
          <Button variant="ghost" size="sm" className="flex-1" disabled={busy || !live.nonStriker} onClick={onSwap}>Swap strike</Button>
        </div>
      </div>

      {live.striker && (
        <WicketSheet
          open={wicketOpen}
          onOpenChange={setWicketOpen}
          striker={live.striker}
          nonStriker={live.nonStriker}
          extra={extra}
          freeHit={live.freeHit}
          value={wicket}
          fielders={fielders}
          bowlerName={live.bowler?.name}
          onDone={(w) => { setWicket(w); touch(); setWicketOpen(false); }}
        />
      )}
    </div>
  );
}
