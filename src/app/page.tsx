'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Play } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { CricketBall } from '@/components/cricket-ball';
import { MatchCard } from '@/components/match/match-card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/auth-context';
import { api } from '@/lib/api';
import { savedMatches } from '@/lib/offline/store';
import type { MatchSnapshot, MatchSummary } from '@/lib/types';

export default function HomePage() {
  const { user } = useAuth();
  const [active, setActive] = useState<MatchSummary[] | null>(null);
  const [recent, setRecent] = useState<MatchSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<MatchSnapshot[]>([]);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    Promise.all([api.listMatches({ status: 'active', limit: 5 }), api.listMatches({ status: 'completed', limit: 3 })])
      .then(([a, c]) => { if (alive) { setActive(a.items); setRecent(c.items); } })
      .catch(() => { if (alive) { setFailed(true); setActive([]); setRecent([]); setSaved(savedMatches()); } });
    return () => { alive = false; };
  }, [user]);

  const first = (user?.displayName || user?.email || 'Scorer').split(/[ @]/)[0];

  return (
    <AppShell>
      <p className="text-sm text-muted-foreground">Hello, {first}</p>

      <section className="relative mt-2 overflow-hidden rounded-2xl bg-plate p-6 text-plate-foreground ring-1 ring-gold/25">
        <CricketBall size={120} color="hsl(var(--noball))" className="absolute -right-8 -top-6" />
        <h1 className="num relative text-4xl font-bold uppercase leading-none">Ready to play?</h1>
        <p className="relative mt-2 max-w-[26ch] text-sm text-white/75">Set up teams, do the toss, and start scoring in under a minute.</p>
        <Button asChild variant="gold" size="lg" className="relative mt-5 w-full">
          <Link href="/new"><Play className="!size-5" /> Start match</Link>
        </Button>
      </section>

      {failed && (
        <p className="mt-4 rounded-lg border border-noball/40 bg-noball/10 p-3 text-sm">
          No connection to the server. Matches saved on this phone are listed below, and scoring still works.
        </p>
      )}

      {failed && saved.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-semibold">Saved on this phone</h2>
          <div className="space-y-3">
            {saved.map((m) => (
              <Link key={m.id} href={`/match/${m.id}`} className="block rounded-lg border bg-card p-3 hover:bg-accent">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{m.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{m.status.replace('_', ' ')}</span>
                </div>
                {m.live && <div className="num mt-1 text-2xl font-bold">{m.live.score} <span className="text-sm font-medium text-muted-foreground">({m.live.overs} ov)</span></div>}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">In progress</h2>
        {active === null ? (
          <Skeleton className="h-28" />
        ) : active.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No match in progress. Start one above.</p>
        ) : (
          <div className="space-y-3">{active.map((m) => <MatchCard key={m.id} match={m} />)}</div>
        )}
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-semibold">Recent results</h2>
          <Link href="/history" className="flex items-center gap-1 text-sm font-semibold text-primary">All history <ArrowRight className="size-4" /></Link>
        </div>
        {recent === null ? (
          <Skeleton className="h-28" />
        ) : recent.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Finished matches are saved here with their day, date and time.</p>
        ) : (
          <div className="space-y-3">{recent.map((m) => <MatchCard key={m.id} match={m} />)}</div>
        )}
      </section>
    </AppShell>
  );
}
