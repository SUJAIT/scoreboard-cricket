'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { MatchSnapshot, TeamKey } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Props {
  match: MatchSnapshot;
  busy: boolean;
  onToss: (b: { mode: 'app' | 'manual'; wonBy?: TeamKey; decision?: 'bat' | 'bowl' }) => Promise<unknown>;
  onDecision: (d: 'bat' | 'bowl') => void;
}

function Coin({ face, flipping }: { face: 'heads' | 'tails' | null; flipping: boolean }) {
  return (
    <div className="mx-auto grid size-28 place-items-center" style={{ perspective: 600 }}>
      <div
        className="num grid size-24 place-items-center rounded-full border-4 border-[hsl(43_70%_38%)] bg-gold text-4xl font-bold text-[hsl(224_60%_8%)] shadow-lg"
        style={flipping ? { animation: 'coinflip 1.3s ease-in-out' } : undefined}
        aria-label={face ? `Coin landed on ${face}` : 'Coin'}
      >
        {face === 'tails' ? 'T' : 'H'}
      </div>
    </div>
  );
}

/** Toss: in the app (coin) or already done (pick the winner), then Bat or Ball. */
export function TossStep({ match, busy, onToss, onDecision }: Props) {
  const [way, setWay] = useState<'ask' | 'manual'>('ask');
  const [winner, setWinner] = useState<TeamKey | null>(null);
  const [flipping, setFlipping] = useState(false);
  const { A, B } = match.teams;
  const wonBy = match.toss.wonBy;

  const flip = async () => {
    setFlipping(true);
    const wait = new Promise((r) => setTimeout(r, 1300));
    await Promise.all([onToss({ mode: 'app' }), wait]);
    setFlipping(false);
  };

  if (match.pending.includes('toss_decision') && wonBy) {
    const name = match.teams[wonBy].name;
    return (
      <Card className="p-4 text-center">
        {match.toss.coin && <Coin face={match.toss.coin} flipping={false} />}
        <h2 className="num mt-2 text-3xl font-bold uppercase">{name} won the toss</h2>
        {match.toss.coin && <p className="mt-1 text-sm text-muted-foreground">{A.name} called heads. It landed on {match.toss.coin}.</p>}
        <p className="mt-4 text-sm font-semibold">What did {name} choose?</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Button size="lg" loading={busy} onClick={() => onDecision('bat')}>Bat first</Button>
          <Button size="lg" variant="secondary" loading={busy} onClick={() => onDecision('bowl')}>Bowl first</Button>
        </div>
      </Card>
    );
  }

  if (way === 'manual') {
    return (
      <Card className="p-4">
        <h2 className="text-lg font-semibold">Who won the toss?</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {([['A', A.name], ['B', B.name]] as const).map(([k, n]) => (
            <button key={k} onClick={() => setWinner(k)} aria-pressed={winner === k} className={cn('min-h-16 rounded-lg border p-3 font-semibold', winner === k ? 'border-primary bg-primary/15 text-primary' : 'bg-card hover:bg-accent')}>{n}</button>
          ))}
        </div>
        {winner && (
          <>
            <p className="mt-4 text-sm font-semibold">What did {match.teams[winner].name} choose?</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Button size="lg" loading={busy} onClick={() => void onToss({ mode: 'manual', wonBy: winner, decision: 'bat' })}>Bat first</Button>
              <Button size="lg" variant="secondary" loading={busy} onClick={() => void onToss({ mode: 'manual', wonBy: winner, decision: 'bowl' })}>Bowl first</Button>
            </div>
          </>
        )}
        <Button variant="ghost" className="mt-3 w-full" onClick={() => setWay('ask')}>Back</Button>
      </Card>
    );
  }

  return (
    <Card className="p-4 text-center">
      <Coin face={null} flipping={flipping} />
      <h2 className="num mt-2 text-3xl font-bold uppercase">Time for the toss</h2>
      <p className="mt-1 text-sm text-muted-foreground">Do you want to do the toss in the app? {A.name} calls heads.</p>
      <div className="mt-4 space-y-3">
        <Button size="lg" variant="gold" className="w-full" disabled={flipping} loading={busy && !flipping} onClick={() => void flip()}>
          {flipping ? 'Flipping…' : 'Yes, flip the coin'}
        </Button>
        <Button size="lg" variant="outline" className="w-full" disabled={flipping} onClick={() => setWay('manual')}>No, I will pick the winner</Button>
      </div>
    </Card>
  );
}
