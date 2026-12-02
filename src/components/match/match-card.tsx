'use client';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ShareButton } from './share-button';
import { when } from '@/lib/format';
import type { MatchStatus, MatchSummary } from '@/lib/types';

const STATUS_LABEL: Record<MatchStatus, string> = {
  setup: 'Toss pending',
  toss_done: 'Ready to start',
  live: 'Live',
  innings_break: 'Innings break',
  completed: 'Completed',
  abandoned: 'Abandoned',
};

export const isActive = (s: MatchStatus) => s === 'setup' || s === 'toss_done' || s === 'live' || s === 'innings_break';

export function MatchCard({ match, onDelete }: { match: MatchSummary; onDelete?: (m: MatchSummary) => void }) {
  const w = when(match.createdAt);
  const href = isActive(match.status) ? `/match/${match.id}` : `/match/${match.id}/scorecard`;
  return (
    <Card className="p-3">
      <Link href={href} className="flex min-w-0 gap-3" aria-label={`${match.title}, ${w.dayLong} ${w.date}`}>
        <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-plate py-2 text-plate-foreground">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-white/70">{w.day}</span>
          <span className="num text-2xl font-bold leading-none">{w.dayNumber}</span>
          <span className="text-[11px] font-medium text-white/70">{w.month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{match.title}</span>
            <Badge variant={match.status === 'live' ? 'live' : match.status === 'completed' ? 'default' : 'muted'} className="shrink-0">
              {STATUS_LABEL[match.status]}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{w.date} at {w.time} · {match.overs} overs{match.venue ? ` · ${match.venue}` : ''}</p>
          <div className="mt-2 space-y-0.5">
            {match.innings.length === 0 ? (
              <p className="text-sm text-muted-foreground">{match.teams.A.name} vs {match.teams.B.name}</p>
            ) : (
              match.innings.map((i) => (
                <div key={i.no} className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate">{i.teamName}</span>
                  <span className="num shrink-0 text-base font-semibold">{i.runs}/{i.wickets} <span className="text-xs font-medium text-muted-foreground">({i.overs})</span></span>
                </div>
              ))
            )}
          </div>
          {match.result.text && <p className="mt-2 text-sm font-semibold text-primary">{match.result.text}</p>}
        </div>
      </Link>
      {(match.status === 'completed' || onDelete) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2">
          {match.status === 'completed' ? (
            <ShareButton
              variant="secondary"
              size="sm"
              label="Share result"
              match={{ id: match.id, shareId: match.shareId, title: match.title, resultText: match.result.text }}
            />
          ) : <span />}
          {onDelete && (
            <button
              onClick={() => onDelete(match)}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-4" /> Delete
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
