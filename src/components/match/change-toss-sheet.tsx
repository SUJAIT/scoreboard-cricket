'use client';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import type { MatchSnapshot, TeamKey } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Props {
  match: MatchSnapshot;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  busy: boolean;
  onSave: (wonBy: TeamKey, decision: 'bat' | 'bowl') => void;
}

/** Wrong team batting or bowling? Fix the toss before play starts. */
export function ChangeTossSheet({ match, open, onOpenChange, busy, onSave }: Props) {
  const [wonBy, setWonBy] = useState<TeamKey>('A');
  const [decision, setDecision] = useState<'bat' | 'bowl'>('bat');

  useEffect(() => {
    if (!open) return;
    setWonBy(match.toss.wonBy ?? 'A');
    setDecision(match.toss.decision ?? 'bat');
  }, [open, match.toss.wonBy, match.toss.decision]);

  const other: TeamKey = wonBy === 'A' ? 'B' : 'A';
  const batFirst = decision === 'bat' ? wonBy : other;
  const bowlFirst: TeamKey = batFirst === 'A' ? 'B' : 'A';

  const pick = (on: boolean) => cn('min-h-14 rounded-lg border p-3 font-semibold transition-colors', on ? 'border-primary bg-primary/15 text-primary' : 'bg-card hover:bg-accent');

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Change the toss"
      description="Chose the wrong team to bat or bowl? Fix it here. Nothing is saved for the players until you press Start play."
    >
      <div className="space-y-5 pb-2">
        <div>
          <div className="mb-2 text-sm font-semibold">Who won the toss?</div>
          <div className="grid grid-cols-2 gap-3">
            {(['A', 'B'] as const).map((k) => (
              <button key={k} aria-pressed={wonBy === k} onClick={() => setWonBy(k)} className={pick(wonBy === k)}>{match.teams[k].name}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 text-sm font-semibold">What did {match.teams[wonBy].name} choose?</div>
          <div className="grid grid-cols-2 gap-3">
            <button aria-pressed={decision === 'bat'} onClick={() => setDecision('bat')} className={pick(decision === 'bat')}>Bat first</button>
            <button aria-pressed={decision === 'bowl'} onClick={() => setDecision('bowl')} className={pick(decision === 'bowl')}>Bowl first</button>
          </div>
        </div>
        <p className="rounded-lg bg-muted p-3 text-sm">
          <span className="font-semibold">{match.teams[batFirst].name}</span> bat first, <span className="font-semibold">{match.teams[bowlFirst].name}</span> bowl first.
        </p>
        <Button size="lg" className="w-full" loading={busy} onClick={() => onSave(wonBy, decision)}>Save toss</Button>
      </div>
    </Sheet>
  );
}
