'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { sides } from '@/lib/players';
import type { MatchSnapshot } from '@/lib/types';

interface Props {
  match: MatchSnapshot;
  /** 1 = start play, 2 = start the second innings */
  innings: 1 | 2;
  busy: boolean;
  onStart: (o: { striker: string; nonStriker: string; bowler: string }) => void;
}

/** "Yes, add players" matches: the umpire chooses the two openers and the opening bowler from dropdowns. */
export function OpenersSelect({ match, innings, busy, onStart }: Props) {
  const { bat, bowl } = sides(match, innings);
  const batting = match.teams[bat];
  const bowling = match.teams[bowl];
  const [striker, setStriker] = useState('');
  const [nonStriker, setNonStriker] = useState('');
  const [bowler, setBowler] = useState('');
  const ok = striker && nonStriker && bowler && striker !== nonStriker;

  return (
    <Card className="p-4">
      <h2 className="text-lg font-semibold">{innings === 1 ? 'Start play' : 'Start the second innings'}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{batting.name} bat, {bowling.name} bowl.</p>
      <div className="mt-4 space-y-4">
        <div>
          <Label htmlFor="striker">Batsman on strike</Label>
          <Select id="striker" value={striker} onChange={(e) => setStriker(e.target.value)}>
            <option value="">Select a batsman</option>
            {batting.players.filter((p) => p.id !== nonStriker).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="nonstriker">Other batsman</Label>
          <Select id="nonstriker" value={nonStriker} onChange={(e) => setNonStriker(e.target.value)}>
            <option value="">Select a batsman</option>
            {batting.players.filter((p) => p.id !== striker).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="bowler">Opening bowler</Label>
          <Select id="bowler" value={bowler} onChange={(e) => setBowler(e.target.value)}>
            <option value="">Select a bowler</option>
            {bowling.players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </div>
      </div>
      <Button size="lg" className="mt-5 w-full" disabled={!ok} loading={busy} onClick={() => onStart({ striker, nonStriker, bowler })}>
        {innings === 1 ? 'Start play' : 'Start innings'}
      </Button>
    </Card>
  );
}
