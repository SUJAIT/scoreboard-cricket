'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, Check, CloudOff, Loader2, MoreHorizontal } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { OverStrip } from '@/components/ball-chip';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CreaseCard } from '@/components/match/crease-card';
import { DeliveryPanel } from '@/components/match/delivery-panel';
import { ChangeTossSheet } from '@/components/match/change-toss-sheet';
import { MatchMenu } from '@/components/match/match-menu';
import { OpenersSelect } from '@/components/match/openers-select';
import { OpenersStep, type OpenerNames } from '@/components/match/openers-step';
import { PickStep } from '@/components/match/pick-step';
import { NameStep } from '@/components/match/name-step';
import { ResultCard } from '@/components/match/result-card';
import { ScorePlate } from '@/components/match/score-plate';
import { TossStep } from '@/components/match/toss-step';
 
import { api, ApiError } from '@/lib/api';
import { autoPlayer, cleanName, isPlaceholder, markNameInput, namedPlayers, resolvePlayer, sides, usesNameInput } from '@/lib/players';
import type { BallInput, MatchSnapshot, Player, TeamKey } from '@/lib/types';
import { useOutbox } from '@/lib/offline/use-outbox';
import type { OutboxStatus } from '@/lib/offline/store';
import { useMatch, useRunner, type SaveState } from '@/lib/use-match';
import { UndoBar } from '@/components/match/undo-bar';

function SaveBadge({ state, outbox }: { state: SaveState; outbox: OutboxStatus }) {
  // scores are always kept on the phone first; this says whether the server has them yet
  if (outbox.pending > 0 && outbox.offline) {
    return <span className="flex items-center gap-1 text-xs font-semibold text-wide"><CloudOff className="size-3.5" />Offline · {outbox.pending} saved on phone</span>;
  }
  if (outbox.pending > 0) {
    return <span className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Syncing {outbox.pending}</span>;
  }
  if (outbox.offline) {
    return <span className="flex items-center gap-1 text-xs font-semibold text-wide"><CloudOff className="size-3.5" />Offline · scoring still works</span>;
  }
  if (state === 'saving') return <span className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Saving</span>;
  if (state === 'offline') return <span className="flex items-center gap-1 text-xs font-semibold text-noball"><CloudOff className="size-3.5" />Not saved</span>;
  return <span className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="size-3.5 text-primary" />Saved</span>;
}

export default function MatchPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { match, setMatch, error, reload } = useMatch(id);
  const runner = useRunner(setMatch);
  const outbox = useOutbox(id);
  const { run, busy, saveState } = runner;
  const [menu, setMenu] = useState(false);
  const [changeToss, setChangeToss] = useState(false);
  const [fixLast, setFixLast] = useState(false); // correcting the last ball while the next bowler or batsman is still to be chosen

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
    // a wicket and a boundary each get their own vibration, so the umpire feels what was saved
    const boundary = (body.runs === 4 || body.runs === 6) && body.boundary !== false && (body.extra === 'none' || body.extra === 'noball');
    const feel = body.wicket ? 'wicket' : boundary ? 'boundary' : 'success';
    const r = await run(() => (correcting ? api.correctLast(match.id, body) : api.addBall(match.id, body)), undefined, feel);
    return r !== null;
  };

  const firstInnings = match.innings[0];
  // "Yes, add players": dropdown lists. "No, skip": the umpire types names.
  const byName = usesNameInput(match);
  const startSelected = (innings: 1 | 2, o: { striker: string; nonStriker: string; bowler: string }) =>
    run(() => (innings === 1 ? api.start(match.id, o) : api.nextInnings(match.id, o)));

  /** Typed names become players (same name = same player, new name = next free slot), then the action runs. */
  const withPlayer = (team: TeamKey, name: string, then: (playerId: string) => Promise<MatchSnapshot>, ok?: string) =>
    run(async () => {
      markNameInput(match.id);
      const r = await resolvePlayer(match.id, match, team, name);
      setMatch(r.snapshot);
      return then(r.id);
    }, ok);

  const playStart = (innings: 1 | 2, names: OpenerNames) =>
    run(async () => {
      markNameInput(match.id);
      const { bat, bowl } = sides(match, innings);
      let snap = match;
      const batUsed: string[] = [];
      let strikerId: string | undefined;
      let partnerId: string | undefined;
      let bowlerId: string | undefined;
      if (names.striker) {
        const r = await resolvePlayer(match.id, snap, bat, names.striker);
        snap = r.snapshot; strikerId = r.id; batUsed.push(r.id);
      }
      if (names.nonStriker) {
        const r = await resolvePlayer(match.id, snap, bat, names.nonStriker);
        snap = r.snapshot; partnerId = r.id; batUsed.push(r.id);
      }
      if (names.bowler) {
        const r = await resolvePlayer(match.id, snap, bowl, names.bowler);
        snap = r.snapshot; bowlerId = r.id;
      }
      if (names.auto) {
        // skipped: empty fields get Player 1, Player 2 and so on
        if (!strikerId) { strikerId = autoPlayer(snap.teams[bat].players, batUsed)?.id; if (strikerId) batUsed.push(strikerId); }
        if (!partnerId && !names.striker) partnerId = autoPlayer(snap.teams[bat].players, batUsed)?.id;
        if (!bowlerId) bowlerId = autoPlayer(snap.teams[bowl].players)?.id;
      }
      if (!strikerId || !bowlerId) throw new ApiError(400, 'No player is available. Add one from the match menu.');
      setMatch(snap);
      const body = { striker: strikerId, ...(partnerId ? { nonStriker: partnerId } : {}), bowler: bowlerId };
      return innings === 1 ? api.start(match.id, body) : api.nextInnings(match.id, body);
    });

  /** Skip in the next batsman / next bowler step: take the next unused numbered player. */
  const skipPick = (options: Player[], act: (playerId: string) => Promise<MatchSnapshot>) =>
    run(() => {
      const pick = options.find((x) => isPlaceholder(x.name)) ?? options[0];
      if (!pick) return Promise.reject(new ApiError(400, 'No player is available. Add one from the match menu.'));
      return act(pick.id);
    });

  const battingKey: TeamKey | null = live ? sides(match, live.inningsNo).bat : null;
  const bowlingKey: TeamKey | null = live ? sides(match, live.inningsNo).bowl : null;
  const bowlerChips = bowlingKey
    ? namedPlayers(match, bowlingKey).filter((n) => n.toLowerCase() !== (live?.lastOverBowler ?? '').toLowerCase())
    : [];

  const needBatsman = !!live && (!live.striker || (!byName && p.includes('new_batsman')));
  const needBowler = !!live && p.includes('new_bowler');

  return (
    <AppShell hideNav>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link href="/" aria-label="Back to home" className="-ml-2 rounded-lg p-2 hover:bg-accent"><ArrowLeft className="size-5" /></Link>
        <div className="min-w-0 flex-1 text-center">
          <div className="truncate font-semibold">{match.title}</div>
          <SaveBadge state={saveState} outbox={outbox} />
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
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted p-3 text-sm">
              <span>
                {match.teams[match.toss.wonBy ?? 'A'].name} won the toss and chose to {match.toss.decision}.{' '}
                <b>{match.teams[match.battingFirst ?? 'A'].name}</b> bat first.
              </span>
              <Button variant="outline" size="sm" className="shrink-0" onClick={() => setChangeToss(true)}>Change</Button>
            </div>
            {/* key: picking another team to bat clears the names or players chosen for the old batting team */}
            {byName
              ? <OpenersStep key={match.battingFirst ?? 'none'} match={match} innings={1} busy={busy} onStart={(o) => void playStart(1, o)} />
              : <OpenersSelect key={match.battingFirst ?? 'none'} match={match} innings={1} busy={busy} onStart={(o) => void startSelected(1, o)} />}
          </>
        )}

        {p.includes('start_innings') && (
          <>
            {firstInnings && (
              <p className="rounded-lg bg-muted p-3 text-sm">
                {firstInnings.battingTeamName} scored {firstInnings.runs}/{firstInnings.wickets} in {firstInnings.overs} overs. {match.teams[match.battingFirst === 'A' ? 'B' : 'A'].name} need {firstInnings.runs + 1} to win.
              </p>
            )}
            {byName
              ? <OpenersStep match={match} innings={2} busy={busy} onStart={(o) => void playStart(2, o)} />
              : <OpenersSelect match={match} innings={2} busy={busy} onStart={(o) => void startSelected(2, o)} />}
          </>
        )}

        {match.status === 'live' && live && (
          <>
            <CreaseCard live={live} />

            <div>
              <div className="mb-2 text-sm font-semibold">{live.overCompleted ? 'Last over' : 'This over'}</div>
              <OverStrip balls={live.thisOver} />
            </div>

            {fixLast && (needBatsman || needBowler) ? (
              <DeliveryPanel
                live={live}
                lastBall={live.lastBall}
                busy={busy}
                offline={saveState === 'offline'}
                onSubmit={submitBall}
                onUndo={() => { setFixLast(false); void run(() => api.undoLast(match.id)); }}
                onSwap={() => void run(() => api.swapStrike(match.id), 'Strike swapped')}
                fielders={!byName && bowlingKey ? match.teams[bowlingKey].players : undefined}
                startCorrecting
                onCorrectionEnd={() => setFixLast(false)}
              />
            ) : needBatsman ? (
              byName && battingKey ? (
                <NameStep
                  title="Who bats next?"
                  label="Batsman name"
                  placeholder="Type the batsman name"
                  busy={busy}
                  onSubmit={(name) => withPlayer(battingKey, name, (id) => api.setBatsman(match.id, id))}
                  onSkip={() => skipPick(live.availableBatsmen, (id) => api.setBatsman(match.id, id))}
                />
              ) : (
                <PickStep
                  title="Who bats next?"
                  label="Next batsman"
                  options={live.availableBatsmen}
                  busy={busy}
                  onPick={(id) => void run(() => api.setBatsman(match.id, id))}
                />
              )
            ) : needBowler ? (
              byName && bowlingKey ? (
                <NameStep
                  title="Who bowls the next over?"
                  label="Bowler name"
                  placeholder="Type the bowler name"
                  hint={live.lastOverBowler ? `${live.lastOverBowler} bowled the last over and cannot bowl the next.` : undefined}
                  suggestions={bowlerChips}
                  busy={busy}
                  onSubmit={(name) => {
                    if (cleanName(name).toLowerCase() === (live.lastOverBowler ?? '').toLowerCase()) { toast.error(`${live.lastOverBowler} bowled the last over. Pick another bowler.`); return; }
                    return withPlayer(bowlingKey, name, (id) => api.setBowler(match.id, id));
                  }}
                  onSkip={() => skipPick(live.availableBowlers, (id) => api.setBowler(match.id, id))}
                />
              ) : (
                <PickStep
                  title="Who bowls the next over?"
                  label="Bowler"
                  hint={live.lastOverBowler ? `${live.lastOverBowler} bowled the last over and cannot bowl the next.` : undefined}
                  options={live.availableBowlers}
                  busy={busy}
                  onPick={(id) => void run(() => api.setBowler(match.id, id))}
                />
              )
            ) : (
              <>
                {byName && live.striker && !live.nonStriker && battingKey && (
                  <NameStep
                    compact
                    title={`${live.striker.name} is batting alone. Add a partner:`}
                    label="Partner"
                    placeholder="Partner name"
                    submitLabel="Add"
                    hint="Optional. Play carries on without one."
                    busy={busy}
                    onSubmit={(name) => withPlayer(battingKey, name, (id) => api.setBatsman(match.id, id), 'Batsman added')}
                  />
                )}
                <DeliveryPanel
                  live={live}
                  lastBall={live.lastBall}
                  busy={busy}
                  offline={saveState === 'offline'}
                  onSubmit={submitBall}
                  onUndo={() => void run(() => api.undoLast(match.id))}
                  onSwap={() => void run(() => api.swapStrike(match.id), 'Strike swapped')}
                  fielders={!byName && bowlingKey ? match.teams[bowlingKey].players : undefined}
                />
              </>
            )}

            {(needBatsman || needBowler) && !fixLast && (
              <UndoBar
                busy={busy}
                hasLastBall={!!live.lastBall}
                canSwap={!!live.striker && !!live.nonStriker}
                onUndo={() => void run(() => api.undoLast(match.id), 'Last ball removed')}
                onCorrect={() => {
                  // with both batsmen at the crease the ball is replaced in one step; after a wicket the ball is removed so the right one can be scored
                  if (live.striker && live.nonStriker) setFixLast(true);
                  else void run(() => api.undoLast(match.id), 'Last ball removed. Score the correct ball now.');
                }}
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
          />
        )}
      </div>

      <ChangeTossSheet
        match={match}
        open={changeToss}
        onOpenChange={setChangeToss}
        busy={busy}
        onSave={async (wonBy, decision) => {
          const r = await run(() => api.toss(match.id, { mode: 'manual', wonBy, decision }), 'Toss changed');
          if (r) setChangeToss(false);
        }}
      />

      <MatchMenu match={match} open={menu} onOpenChange={setMenu} runner={runner} onDeleted={() => router.replace('/history')} />
    </AppShell>
  );
}
