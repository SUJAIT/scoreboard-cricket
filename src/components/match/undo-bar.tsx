'use client';
import { Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  busy: boolean;
  hasLastBall: boolean;
  canSwap: boolean;
  onUndo: () => void;
  onCorrect: () => void;
  onSwap: () => void;
}

/** The same bottom bar as the scoring panel, kept while the next bowler or batsman is being chosen. */
export function UndoBar({ busy, hasLastBall, canSwap, onUndo, onCorrect, onSwap }: Props) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 border-t bg-background/95 px-4 pb-safe pt-3 backdrop-blur">
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" className="flex-1" disabled={busy || !hasLastBall} onClick={onUndo}><Undo2 /> Undo last</Button>
        <Button variant="ghost" size="sm" className="flex-1" disabled={busy || !hasLastBall} onClick={onCorrect}>Correct last</Button>
        <Button variant="ghost" size="sm" className="flex-1" disabled={busy || !canSwap} onClick={onSwap}>Swap strike</Button>
      </div>
    </div>
  );
}
