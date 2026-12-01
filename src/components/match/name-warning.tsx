'use client';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** labels of the empty fields, e.g. ["Batsman on strike"] */
  missing: string[];
  onSkip: () => void;
}

/** Shown when the umpire taps Start play (or Done) with a name left empty. */
export function NameWarning({ open, onOpenChange, missing, onSkip }: Props) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Please enter the players' names"
      description="For a proper, professional scoreboard, please input the original players' names."
    >
      <div className="space-y-4 pb-2">
        <p className="rounded-lg bg-muted p-3 text-sm">
          Empty: <span className="font-semibold">{missing.join(', ')}</span>
        </p>
        <p className="text-sm text-muted-foreground">
          If you skip, the app names them automatically: Player 1, Player 2 and so on. You can rename anyone later from the match menu.
        </p>
        <div className="grid gap-3">
          <Button size="lg" onClick={() => onOpenChange(false)}>Enter names</Button>
          <Button size="lg" variant="outline" onClick={onSkip}>Skip, name them Player 1, Player 2</Button>
        </div>
      </div>
    </Sheet>
  );
}
