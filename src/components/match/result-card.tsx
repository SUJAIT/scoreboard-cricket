'use client';
import Link from 'next/link';
import { FileText, Plus, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { MatchSnapshot } from '@/lib/types';
import { ShareButton } from './share-button';

interface Props {
  match: MatchSnapshot;
  busy: boolean;
  onUndo: () => void;
}

/** Shown when the match is over: result, scores, and the next steps. */
export function ResultCard({ match, busy, onUndo }: Props) {
  return (
    <Card className="p-4">
      <h2 className="num text-3xl font-bold uppercase text-primary">{match.result.text ?? 'Match finished'}</h2>
      <div className="mt-3 space-y-1.5">
        {match.innings.map((i) => (
          <div key={i.no} className="flex items-baseline justify-between gap-2">
            <span className="truncate font-medium">{i.battingTeamName}</span>
            <span className="num text-xl font-semibold">{i.runs}/{i.wickets} <span className="text-sm font-medium text-muted-foreground">({i.overs} ov)</span></span>
          </div>
        ))}
      </div>
      <ShareButton
        variant="gold"
        size="lg"
        className="mt-5 w-full"
        label="Share result link"
        match={{ id: match.id, shareId: match.shareId, title: match.title, resultText: match.result.text, isPublic: match.isPublic }}
      />
      <p className="mt-2 text-center text-xs text-muted-foreground">Anyone can open the link and see the result. No sign in needed.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button asChild><Link href={`/match/${match.id}/scorecard`}><FileText /> Full scorecard</Link></Button>
        <Button asChild variant="outline"><Link href="/new"><Plus /> New match</Link></Button>
        {match.status === 'completed' && <Button variant="ghost" disabled={busy} onClick={onUndo}><Undo2 /> Undo last ball</Button>}
      </div>
    </Card>
  );
}
