'use client';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { Brand } from '@/components/brand';
import { OverStrip } from '@/components/ball-chip';
import { CreaseCard } from '@/components/match/crease-card';
import { ScorecardView } from '@/components/match/scorecard-view';
import { ScorePlate } from '@/components/match/score-plate';
import { ThemeToggle } from '@/components/theme-toggle';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { API_BASE, api, ApiError } from '@/lib/api';
import { when } from '@/lib/format';
import type { InningsScorecard, MatchSnapshot } from '@/lib/types';

/** Public live scoreboard: no sign in. Updates arrive over Server-Sent Events. */
export default function LivePage() {
  const { shareId } = useParams<{ shareId: string }>();
  const [match, setMatch] = useState<MatchSnapshot | null>(null);
  const [cards, setCards] = useState<InningsScorecard[]>([]);
  const [tab, setTab] = useState<'live' | 'card'>('live');
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(true);
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const fetchAll = useCallback(async () => {
    try {
      const full = await api.publicMatch(shareId);
      const { scorecards, ...snap } = full;
      setMatch(snap);
      setCards(scorecards);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? 'This match link is not available. Ask the scorer for a new link.' : 'Could not load the match. Check your connection.');
    }
  }, [shareId]);

  useEffect(() => { void fetchAll(); }, [fetchAll]);

  useEffect(() => {
    const es = new EventSource(`${API_BASE}/public/matches/${shareId}/stream`);
    es.addEventListener('snapshot', (e) => {
      setMatch(JSON.parse((e as MessageEvent<string>).data) as MatchSnapshot);
      setConnected(true);
      if (tabRef.current === 'card') void fetchAll();
    });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, [shareId, fetchAll]);

  useEffect(() => { if (tab === 'card') void fetchAll(); }, [tab, fetchAll]);

  const w = match ? when(match.updatedAt ?? undefined) : null;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b bg-background/85 pt-safe backdrop-blur">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Brand compact />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-lg space-y-4 px-4 pb-safe pt-5">
        {error && !match && <Card className="p-5 text-center font-semibold">{error}</Card>}
        {!match && !error && <><Skeleton className="h-10 w-2/3" /><Skeleton className="h-44" /><Skeleton className="h-32" /></>}
        {match && (
          <>
            <div>
              <h1 className="num text-3xl font-bold uppercase">{match.title}</h1>
              {w && <p className="text-sm text-muted-foreground">{match.overs} overs · updated {w.time}{match.venue ? ` · ${match.venue}` : ''}</p>}
            </div>
            {!connected && match.status === 'live' && (
              <p className="flex items-center gap-2 rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm"><WifiOff className="size-4" /> Reconnecting. The score may be a few seconds behind.</p>
            )}
            <ScorePlate match={match} />
            <Segmented value={tab} onChange={setTab} options={[{ value: 'live', label: 'Live' }, { value: 'card', label: 'Scorecard' }]} />
            {tab === 'live' ? (
              match.live ? (
                <>
                  <CreaseCard live={match.live} />
                  <div>
                    <div className="mb-2 text-sm font-semibold">{match.live.overCompleted ? 'Last over' : 'This over'}</div>
                    <OverStrip balls={match.live.thisOver} />
                  </div>
                </>
              ) : (
                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Play has not started. This page updates by itself.</p>
              )
            ) : (
              <ScorecardView scorecards={cards} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
