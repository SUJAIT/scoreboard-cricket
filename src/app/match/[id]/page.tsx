'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, Check, CloudOff, Loader2, MoreHorizontal } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { OverStrip } from '@/components/ball-chip';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CreaseCard } from '@/components/match/crease-card';
import { DeliveryPanel } from '@/components/match/delivery-panel';
import { MatchMenu } from '@/components/match/match-menu';
import { OpenersStep } from '@/components/match/openers-step';
import { PickStep } from '@/components/match/pick-step';
import { ResultCard } from '@/components/match/result-card';
import { ScorePlate } from '@/components/match/score-plate';
import { TossStep } from '@/components/match/toss-step';
import { api } from '@/lib/api';
import type { BallInput } from '@/lib/types';
import { useMatch, useRunner, type SaveState } from '@/lib/use-match';

function SaveBadge({ state }: { state: SaveState }) {
  if (state === 'saving') return <span className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Saving</span>;
  if (state === 'offline') return <span className="flex items-center gap-1 text-xs font-semibold text-noball"><CloudOff className="size-3.5" />Not saved</span>;
  return <span className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="size-3.5 text-primary" />Saved</span>;
}

export default function MatchPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { match, setMatch, error, reload } = useMatch(id);
  const runner = useRunner(setMatch);
  const { run, busy, saveState } = runner;
  const [menu, setMenu] = useState(false);

  if (error && !match) {
    return (
      <AppShell hideNav>
        <Card className="p-5 text-center">
          <p className="font-semibold">{error}</p>
          <div className="mt-4 flex justify-center gap-3">
            <Button variant="outline" onClick={() => void reload()}>Try again</Button>
            <Button asChild variant="secondary"><Link href="/">Home</Link></Button>
          </div>
        </Card>
      </AppShell>
    );
  }

  if (!match) {
    return (
      <AppShell hideNav>
        <div className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-44" /><Skeleton className="h-32" /></div>
      </AppShell>
    );
  }

  const live = match.live;
  const p = match.pending;
  const finished = match.status === 'completed' || match.status === 'abandoned';

  const submitBall = async (body: BallInput, correcting: boolean) => {
    const r = await run(() => (correcting ? api.correctLast(match.id, body) : api.addBall(match.id, body)));
    return r !== null;
  };

  const firstInnings = match.innings[0];

  return (
    <AppShell hideNav>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link href="/" aria-label="Back to home" className="-ml-2 rounded-lg p-2 hover:bg-accent"><ArrowLeft className="size-5" /></Link>
        <div className="min-w-0 flex-1 text-center">
          <div className="truncate font-semibold">{match.title}</div>
          <SaveBadge state={saveState} />
        </div>
        <Button variant="ghost" size="icon" aria-label="Match options" onClick={() => setMenu(true)}><MoreHorizontal className="!size-5" /></Button>
      </div>

      <div className="space-y-4">
        <ScorePlate match={match} />

        {(p.includes('toss') || p.includes('toss_decision')) && (
          <TossStep
            match={match}
            busy={busy}
            onToss={(b) => run(() => api.toss(match.id, b))}
            onDecision={(d) => void run(() => api.tossDecision(match.id, d))}
          />
        )}

        {p.includes('start_match') && (
          <>
            <p className="rounded-lg bg-muted p-3 text-sm">
              {match.teams[match.toss.wonBy ?? 'A'].name} won the toss and chose to {match.toss.decision}.
            </p>
            <OpenersStep match={match} innings={1} busy={busy} onStart={(o) => void run(() => api.start(match.id, o))} />
          </>
        )}

        {p.includes('start_innings') && (
          <>
            {firstInnings && (
              <p className="rounded-lg bg-muted p-3 text-sm">
                {firstInnings.battingTeamName} scored {firstInnings.runs}/{firstInnings.wickets} in {firstInnings.overs} overs. {match.teams[match.battingFirst === 'A' ? 'B' : 'A'].name} need {firstInnings.runs + 1} to win.
              </p>
            )}
            <OpenersStep match={match} innings={2} busy={busy} onStart={(o) => void run(() => api.nextInnings(match.id, o))} />
          </>
        )}

        {match.status === 'live' && live && (
          <>
            <CreaseCard live={live} />

            <div>
              <div className="mb-2 text-sm font-semibold">{live.overCompleted ? 'Last over' : 'This over'}</div>
              <OverStrip balls={live.thisOver} />
            </div>

            {p.includes('new_batsman') ? (
              <PickStep
                title="Who bats next?"
                label="Next batsman"
                options={live.availableBatsmen}
                busy={busy}
                onPick={(pid) => void run(() => api.setBatsman(match.id, pid))}
              />
            ) : p.includes('new_bowler') ? (
              <PickStep
                title="Who bowls the next over?"
                label="Bowler"
                hint={live.lastOverBowler ? `${live.lastOverBowler} bowled the last over and cannot bowl the next.` : undefined}
                options={live.availableBowlers}
                busy={busy}
                onPick={(pid) => void run(() => api.setBowler(match.id, pid))}
              />
            ) : (
              <DeliveryPanel
                live={live}
                lastBall={live.lastBall}
                busy={busy}
                offline={saveState === 'offline'}
                onSubmit={submitBall}
                onUndo={() => void run(() => api.undoLast(match.id))}
                onSwap={() => void run(() => api.swapStrike(match.id), 'Strike swapped')}
              />
            )}
          </>
        )}

        {finished && (
          <ResultCard
            match={match}
            busy={busy}
            onUndo={() => void run(() => api.undoLast(match.id), 'Last ball removed')}
            onShare={() => setMenu(true)}
          />
        )}
      </div>

      <MatchMenu match={match} open={menu} onOpenChange={setMenu} runner={runner} onDeleted={() => router.replace('/history')} />
    </AppShell>
  );
}
