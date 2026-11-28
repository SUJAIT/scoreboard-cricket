'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { ScorecardView } from '@/components/match/scorecard-view';
import { ScorePlate } from '@/components/match/score-plate';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';
import { when } from '@/lib/format';
import type { InningsScorecard, MatchSnapshot } from '@/lib/types';

export default function ScorecardPage() {
  const { id } = useParams<{ id: string }>();
  const [match, setMatch] = useState<MatchSnapshot | null>(null);
  const [cards, setCards] = useState<InningsScorecard[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([api.getMatch(id), api.getScorecard(id)])
      .then(([m, c]) => { if (alive) { setMatch(m); setCards(c); } })
      .catch((e) => { if (alive) setError(e instanceof ApiError ? e.message : 'Could not load the scorecard.'); });
    return () => { alive = false; };
  }, [id]);

  const w = match ? when(match.updatedAt ?? undefined) : null;
  const active = match && ['setup', 'toss_done', 'live', 'innings_break'].includes(match.status);

  return (
    <AppShell wide>
      <Link href="/history" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> History</Link>
      {error && <p className="rounded-lg border border-noball/40 bg-noball/10 p-3 text-sm">{error}</p>}
      {!match && !error && <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>}
      {match && cards && (
        <div className="space-y-5">
          <div>
            <h1 className="num text-3xl font-bold uppercase">{match.title}</h1>
            {w && <p className="text-sm text-muted-foreground">{w.dayLong}, {w.date} at {w.time}{match.venue ? ` · ${match.venue}` : ''}</p>}
          </div>
          <ScorePlate match={match} />
          {active && <Button asChild className="w-full"><Link href={`/match/${match.id}`}><Play /> Back to scoring</Link></Button>}
          <ScorecardView scorecards={cards} />
        </div>
      )}
    </AppShell>
  );
}
