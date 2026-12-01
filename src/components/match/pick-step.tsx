'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { Player } from '@/lib/types';

interface Props {
  title: string;
  label: string;
  hint?: string;
  options: Player[];
  busy: boolean;
  onPick: (playerId: string) => void;
}

/** "Yes, add players" matches: dropdown + Done for the next batsman, or the bowler of the next over. */
export function PickStep({ title, label, hint, options, busy, onPick }: Props) {
  const [id, setId] = useState('');
  return (
    <Card className="p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-4">
        <Label htmlFor="pick">{label}</Label>
        <Select id="pick" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Select a player</option>
          {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </div>
      {options.length === 0 && <p className="mt-3 text-sm text-noball">No player is available. Add a player from the match menu.</p>}
      <Button size="lg" className="mt-4 w-full" disabled={!id} loading={busy} onClick={() => onPick(id)}>Done</Button>
    </Card>
  );
}
