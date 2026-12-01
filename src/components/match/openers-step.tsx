'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
 
import type { MatchSnapshot } from '@/lib/types';
import { cn } from '@/lib/utils';
import { NameWarning } from './name-warning';
import { cleanName, namedPlayers, sides } from '@/lib/players';

/** auto = the umpire skipped the warning: empty fields become Player 1, Player 2... */
export interface OpenerNames { striker: string; nonStriker: string; bowler: string; auto?: boolean }

interface Props {
  match: MatchSnapshot;
  /** 1 = start play, 2 = start the second innings */
  innings: 1 | 2;
  busy: boolean;
  onStart: (names: OpenerNames) => void;
}

/** Play start: type the batsman name(s) and the bowler. One batsman is enough; the second can come later. */
export function OpenersStep({ match, innings, busy, onStart }: Props) {
  const { bat, bowl } = sides(match, innings);
  const [striker, setStriker] = useState('');
  const [nonStriker, setNonStriker] = useState('');
  const [bowler, setBowler] = useState('');
  const [warn, setWarn] = useState(false);
  const bowlers = namedPlayers(match, bowl);

  const s = cleanName(striker);
  const n = cleanName(nonStriker);
  const same = n !== '' && s.toLowerCase() === n.toLowerCase();
  const b = cleanName(bowler);
  const missing = [s === '' && 'Batsman on strike', b === '' && 'Bowler'].filter(Boolean) as string[];
  const names = { striker: s, nonStriker: n, bowler: b };
  const submit = () => (missing.length > 0 ? setWarn(true) : onStart(names));

  return (
    <Card className="p-4">
      <h2 className="text-lg font-semibold">{innings === 1 ? 'Play start' : 'Start the second innings'}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{match.teams[bat].name} bat, {match.teams[bowl].name} bowl. Type only the names you need now. Everything else is counted for you.</p>
      <div className="mt-4 space-y-4">
        <div>
          <Label htmlFor="striker">Batsman on strike</Label>
          <Input id="striker" autoComplete="off" value={striker} maxLength={60} placeholder="Batsman name" onChange={(e) => setStriker(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="nonstriker">Second batsman (optional)</Label>
          <Input id="nonstriker" autoComplete="off" value={nonStriker} maxLength={60} placeholder="Leave empty to bat alone" onChange={(e) => setNonStriker(e.target.value)} />
          {same && <p className="mt-1 text-sm text-noball">The two batsmen need different names.</p>}
        </div>
        <div>
          <Label htmlFor="bowler">Bowler</Label>
          <Input id="bowler" autoComplete="off" value={bowler} maxLength={60} placeholder="Bowler name" onChange={(e) => setBowler(e.target.value)} />
          {bowlers.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {bowlers.slice(0, 8).map((b) => (
                <button key={b} type="button" onClick={() => setBowler(b)} className={cn('rounded-full border px-3 py-1.5 text-sm font-medium', bowler === b ? 'border-primary bg-primary/15 text-primary' : 'bg-background text-muted-foreground hover:bg-accent')}>{b}</button>
              ))}
            </div>
          )}
        </div>
      </div>
      <Button size="lg" className="mt-5 w-full" disabled={same} loading={busy} onClick={submit}>
        {innings === 1 ? 'Play start' : 'Start innings'}
      </Button>
      <NameWarning open={warn} onOpenChange={setWarn} missing={missing} onSkip={() => { setWarn(false); onStart({ ...names, auto: true }); }} />
    </Card>
  );
}
