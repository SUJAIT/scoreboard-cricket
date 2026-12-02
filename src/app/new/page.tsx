'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/app-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';
 
import { markNameInput } from '@/lib/players';
import { cn } from '@/lib/utils';
import { buzz } from '@/lib/haptics';

type Step = 'teams' | 'addPlayers' | 'equal' | 'counts' | 'playersA' | 'playersB' | 'overs';

interface Draft {
  step: Step;
  teamA: string;
  teamB: string;
  addPlayers: boolean | null;
  equal: boolean | null;
  countA: number;
  countB: number;
  namesA: string[];
  namesB: string[];
  overs: number;
}

const INITIAL: Draft = {
  step: 'teams', teamA: '', teamB: '', addPlayers: null, equal: null,
  countA: 11, countB: 11, namesA: [], namesB: [], overs: 10,
};
const KEY = 'fajr:new-match-draft';
const OVER_CHIPS = [5, 6, 8, 10, 15, 20];

function Stepper({ value, onChange, min = 2, max = 25, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border bg-card p-3">
      <span className="font-medium">{label}</span>
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="icon" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(min, value - 1))}><Minus /></Button>
        <span className="num w-10 text-center text-3xl font-bold">{value}</span>
        <Button variant="secondary" size="icon" aria-label={`More ${label}`} onClick={() => onChange(Math.min(max, value + 1))}><Plus /></Button>
      </div>
    </div>
  );
}

function Choice({ title, hint, onClick, tone = 'default' }: { title: string; hint: string; onClick: () => void; tone?: 'default' | 'primary' }) {
  return (
    <button
      onClick={onClick}
      className={cn('w-full rounded-xl border p-4 text-left transition-colors active:scale-[0.99]', tone === 'primary' ? 'border-primary/50 bg-primary/10 hover:bg-primary/15' : 'bg-card hover:bg-accent')}
    >
      <div className="text-lg font-semibold">{title}</div>
      <div className="mt-0.5 text-sm text-muted-foreground">{hint}</div>
    </button>
  );
}

export default function NewMatchPage() {
  const router = useRouter();
  const [d, setD] = useState<Draft>(INITIAL);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const history = useRef<Step[]>([]);

  // auto-save the form so a refresh or a dropped connection never loses what was typed
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setD({ ...INITIAL, ...(JSON.parse(raw) as Draft) });
    } catch { /* storage unavailable */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* ignore */ }
  }, [d, ready]);

  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const go = (step: Step, p: Partial<Draft> = {}) => {
    history.current.push(d.step);
    patch({ ...p, step });
  };
  const back = () => {
    const prev = history.current.pop();
    if (prev) patch({ step: prev });
    else router.push('/');
  };

  const resize = (names: string[], n: number) => Array.from({ length: n }, (_, i) => names[i] ?? '');
  const nameA = d.teamA.trim() || 'Team A';
  const nameB = d.teamB.trim() || 'Team B';
  const sameName = nameA.toLowerCase() === nameB.toLowerCase();

  const create = async () => {
    setBusy(true);
    try {
      const pl = (names: string[]) => (d.addPlayers ? names.map((n) => (n.trim() ? n.trim() : null)) : undefined);
      const match = await api.createMatch({
        overs: d.overs,
        teamA: { name: d.teamA.trim() || undefined, players: pl(d.namesA) },
        teamB: { name: d.teamB.trim() || undefined, players: pl(d.namesB) },
      });
      // "No, skip": the umpire will type the names when play starts
      if (!d.addPlayers) markNameInput(match.id);
      try { localStorage.removeItem(KEY); } catch { /* ignore */ }
      buzz('success');
      router.replace(`/match/${match.id}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not create the match.');
      setBusy(false);
    }
  };

  if (!ready) return <AppShell><div className="h-40" /></AppShell>;

  const players = (key: 'namesA' | 'namesB', team: string, next: () => void, nextLabel: string) => (
    <>
      <h1 className="num text-3xl font-bold uppercase">{team} players</h1>
      <p className="mt-1 text-sm text-muted-foreground">Leave a name empty to use Player 1, Player 2 and so on. You can rename anyone later during the match.</p>
      <div className="mt-5 space-y-2.5">
        {d[key].map((n, i) => (
          <Input
            key={i}
            aria-label={`${team} player ${i + 1}`}
            value={n}
            maxLength={60}
            placeholder={`Player ${i + 1}`}
            onChange={(e) => patch({ [key]: d[key].map((x, j) => (j === i ? e.target.value : x)) } as Partial<Draft>)}
          />
        ))}
      </div>
      <Button size="lg" className="mt-6 w-full" onClick={next}>{nextLabel}</Button>
    </>
  );

  return (
    <AppShell>
      <button onClick={back} className="mb-4 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back
      </button>

      {d.step === 'teams' && (
        <>
          <h1 className="num text-3xl font-bold uppercase">Name the teams</h1>
          <p className="mt-1 text-sm text-muted-foreground">Names are optional. Empty names become Team A and Team B.</p>
          <div className="mt-5 space-y-4">
            <div><Label htmlFor="ta">First team</Label><Input id="ta" value={d.teamA} maxLength={60} placeholder="Team A" onChange={(e) => patch({ teamA: e.target.value })} /></div>
            <div><Label htmlFor="tb">Second team</Label><Input id="tb" value={d.teamB} maxLength={60} placeholder="Team B" onChange={(e) => patch({ teamB: e.target.value })} /></div>
          </div>
          {sameName && <p className="mt-3 text-sm text-noball">The two teams need different names.</p>}
          <Button size="lg" className="mt-6 w-full" disabled={sameName} onClick={() => go('addPlayers')}>Continue</Button>
        </>
      )}

      {d.step === 'addPlayers' && (
        <>
          <h1 className="num text-3xl font-bold uppercase">Add players?</h1>
          <p className="mt-1 text-sm text-muted-foreground">Add every player now and pick them from lists during the match, or skip and type the names when play starts.</p>
          <div className="mt-5 space-y-3">
            <Choice tone="primary" title="Yes, add players" hint="Enter names for both teams, then choose players from lists" onClick={() => go('equal', { addPlayers: true })} />
            <Choice title="No, skip" hint="Type the batsman and bowler names when play starts" onClick={() => go('overs', { addPlayers: false })} />
          </div>
        </>
      )}

      {d.step === 'equal' && (
        <>
          <h1 className="num text-3xl font-bold uppercase">Same number of players?</h1>
          <p className="mt-1 text-sm text-muted-foreground">Local matches often have uneven teams. Both are fine.</p>
          <div className="mt-5 space-y-3">
            <Choice tone="primary" title="Yes, equal teams" hint="Pick one number for both teams" onClick={() => go('counts', { equal: true })} />
            <Choice title="No, different sizes" hint="Pick a number for each team" onClick={() => go('counts', { equal: false })} />
          </div>
        </>
      )}

      {d.step === 'counts' && (
        <>
          <h1 className="num text-3xl font-bold uppercase">How many players?</h1>
          <div className="mt-5 space-y-3">
            {d.equal ? (
              <Stepper label="Players in each team" value={d.countA} onChange={(n) => patch({ countA: n, countB: n })} />
            ) : (
              <>
                <Stepper label={`${nameA} players`} value={d.countA} onChange={(n) => patch({ countA: n })} />
                <Stepper label={`${nameB} players`} value={d.countB} onChange={(n) => patch({ countB: n })} />
              </>
            )}
          </div>
          <Button size="lg" className="mt-6 w-full" onClick={() => go('playersA', { namesA: resize(d.namesA, d.countA), namesB: resize(d.namesB, d.equal ? d.countA : d.countB) })}>
            Add {nameA} players
          </Button>
        </>
      )}

      {d.step === 'playersA' && players('namesA', nameA, () => go('playersB'), `Save and add ${nameB} players`)}
      {d.step === 'playersB' && players('namesB', nameB, () => go('overs'), 'Save players')}

      {d.step === 'overs' && (
        <>
          <h1 className="num text-3xl font-bold uppercase">How many overs?</h1>
          <p className="mt-1 text-sm text-muted-foreground">Each innings lasts this many overs of 6 balls.</p>
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            {OVER_CHIPS.map((o) => (
              <button
                key={o}
                onClick={() => patch({ overs: o })}
                aria-pressed={d.overs === o}
                className={cn('num h-14 rounded-lg border text-2xl font-bold transition-colors', d.overs === o ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-accent')}
              >
                {o}
              </button>
            ))}
          </div>
          <div className="mt-4">
            <Label htmlFor="ov">Or type a number (1 to 50)</Label>
            <Input id="ov" type="number" inputMode="numeric" min={1} max={50} value={d.overs} onChange={(e) => patch({ overs: Math.min(50, Math.max(1, Number(e.target.value) || 1)) })} />
          </div>
          <p className="mt-5 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{nameA} vs {nameB}</span>, {d.overs} overs. The toss is next.
          </p>
          <Button size="lg" className="mt-4 w-full" loading={busy} onClick={() => void create()}>Create match</Button>
        </>
      )}
    </AppShell>
  );
}
