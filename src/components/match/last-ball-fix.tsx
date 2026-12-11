'use client';
import { Undo2 } from 'lucide-react';
import { BallChip } from '@/components/ball-chip';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { BallLabel } from '@/lib/types';

interface Props {
  ball: BallLabel;
  busy: boolean;
  onUndo: () => void;
  onCorrect: () => void;
}

/** Shown while the next bowler or batsman is being chosen: the last ball can still be undone or corrected. */
export function LastBallFix({ ball, busy, onUndo, onCorrect }: Props) {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-3">
        <BallChip ball={ball} size={36} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">Wrong last ball?</div>
          <div className="text-xs text-muted-foreground">Fix it before the next bowler or batsman is chosen.</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={busy} onClick={onUndo}><Undo2 /> Undo last</Button>
        <Button variant="outline" disabled={busy} onClick={onCorrect}>Correct last</Button>
      </div>
    </Card>
  );
}
