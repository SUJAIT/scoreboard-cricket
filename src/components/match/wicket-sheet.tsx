'use client';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import type { BatterLine, Extra, WicketKind } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface WicketDraft { kind: WicketKind; playerOut: string; fielder: string }

const ALL: { kind: WicketKind; label: string }[] = [
  { kind: 'bowled', label: 'Bowled' },
  { kind: 'caught', label: 'Caught' },
  { kind: 'lbw', label: 'LBW' },
  { kind: 'run_out', label: 'Run out' },
  { kind: 'stumped', label: 'Stumped' },
  { kind: 'hit_wicket', label: 'Hit wicket' },
  { kind: 'obstructing_field', label: 'Obstructing the field' },
];

/** Same rules the server enforces, so the umpire only sees choices that will be accepted. */
export function allowedKinds(extra: Extra, freeHit: boolean): WicketKind[] {
  if (extra === 'noball' || freeHit) return ['run_out', 'obstructing_field'];
  if (extra === 'wide') return ['stumped', 'run_out', 'hit_wicket', 'obstructing_field'];
  return ALL.map((k) => k.kind);
}

export const kindLabel = (k: WicketKind) => ALL.find((x) => x.kind === k)?.label ?? k;
const NEEDS_FIELDER: WicketKind[] = ['caught', 'run_out', 'stumped'];
const NON_STRIKER_OK: WicketKind[] = ['run_out', 'obstructing_field'];

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  striker: BatterLine;
  nonStriker: BatterLine;
  extra: Extra;
  freeHit: boolean;
  value: WicketDraft | null;
  onDone: (w: WicketDraft) => void;
}

/** "Who is out?" popup from the spec: pick the batsman, how, and press Done. */
export function WicketSheet({ open, onOpenChange, striker, nonStriker, extra, freeHit, value, onDone }: Props) {
  const kinds = allowedKinds(extra, freeHit);
  const [out, setOut] = useState(striker.playerId);
  const [kind, setKind] = useState<WicketKind | null>(null);
  const [fielder, setFielder] = useState('');

  useEffect(() => {
    if (!open) return;
    setOut(value?.playerOut ?? striker.playerId);
    setKind(value?.kind ?? null);
    setFielder(value?.fielder ?? '');
  }, [open, value, striker.playerId]);

  const pickKind = (k: WicketKind) => {
    setKind(k);
    if (!NON_STRIKER_OK.includes(k)) setOut(striker.playerId);
  };

  const nonStrikerAllowed = kind !== null && NON_STRIKER_OK.includes(kind);

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Who is out?" description={freeHit ? 'Free hit: only a run out or obstruction counts.' : undefined}>
      <div className="space-y-5 pb-2">
        <div className="grid grid-cols-2 gap-2.5">
          {[striker, nonStriker].map((b) => {
            const isStriker = b.playerId === striker.playerId;
            const disabled = !isStriker && !nonStrikerAllowed;
            return (
              <button
                key={b.playerId}
                disabled={disabled}
                onClick={() => setOut(b.playerId)}
                aria-pressed={out === b.playerId}
                className={cn('rounded-lg border p-3 text-left disabled:opacity-40', out === b.playerId ? 'border-noball bg-noball/10' : 'bg-card')}
              >
                <div className="truncate font-semibold">{b.name}</div>
                <div className="text-xs text-muted-foreground">{isStriker ? 'On strike' : 'Non-striker'} · {b.runs} ({b.balls})</div>
              </button>
            );
          })}
        </div>
        {!nonStrikerAllowed && <p className="-mt-3 text-xs text-muted-foreground">Only a run out or obstruction can dismiss the non-striker. Pick it below to unlock.</p>}

        <div>
          <Label>How out</Label>
          <div className="grid grid-cols-2 gap-2">
            {ALL.filter((k) => kinds.includes(k.kind)).map((k) => (
              <button
                key={k.kind}
                onClick={() => pickKind(k.kind)}
                aria-pressed={kind === k.kind}
                className={cn('h-12 rounded-lg border px-3 text-sm font-semibold', kind === k.kind ? 'border-noball bg-noball text-white' : 'bg-card hover:bg-accent', k.kind === 'obstructing_field' && 'col-span-2')}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>

        {kind && NEEDS_FIELDER.includes(kind) && (
          <div>
            <Label htmlFor="fielder">{kind === 'stumped' ? 'Wicketkeeper (optional)' : 'Fielder (optional)'}</Label>
            <Input id="fielder" value={fielder} maxLength={60} onChange={(e) => setFielder(e.target.value)} placeholder="Name" />
          </div>
        )}

        <Button size="lg" className="w-full" disabled={!kind} onClick={() => { if (kind) onDone({ kind, playerOut: out, fielder: fielder.trim() }); }}>
          Done
        </Button>
      </div>
    </Sheet>
  );
}
