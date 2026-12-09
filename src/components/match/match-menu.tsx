'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronRight, Copy, FileText, Flag, Link2, Share2, Trash2, UserPen, Users, ArrowLeftRight, Ban, Minus, Plus, Timer, UserCog, Vibrate } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Segmented } from '@/components/ui/segmented';
import { Sheet } from '@/components/ui/sheet';
import { api, ApiError } from '@/lib/api';
import { hapticsOn, hapticsSupported, setHaptics } from '@/lib/haptics';
import { cleanName, markNameInput, namedPlayers, resolvePlayer, usesNameInput } from '@/lib/players';
import type { MatchSnapshot, TeamKey } from '@/lib/types';
import type { useRunner } from '@/lib/use-match';
import { cn } from '@/lib/utils';

type View = 'menu' | 'share' | 'players' | 'bowler' | 'batsman' | 'overs' | 'end' | 'abandon' | 'delete';
type Runner = ReturnType<typeof useRunner>;

interface Props {
  match: MatchSnapshot;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  runner: Runner;
  onDeleted: () => void;
}

const TITLES: Record<View, string> = {
  menu: 'Match options', share: 'Share live scoreboard', players: 'Players', bowler: 'Change bowler', batsman: 'Change batsman', overs: 'Change overs',
  end: 'End this innings?', abandon: 'Abandon match?', delete: 'Delete this match?',
};

export function MatchMenu({ match, open, onOpenChange, runner, onDeleted }: Props) {
  const [view, setView] = useState<View>('menu');
  const close = (o: boolean) => { onOpenChange(o); if (!o) setTimeout(() => setView('menu'), 200); };
  const { run, busy } = runner;
  const live = match.status === 'live' && match.live;
  const finished = match.status === 'completed' || match.status === 'abandoned';
  // always the address this app is open on, so the link works for viewers (a server-side setting can point at another host)
  const link = typeof window !== 'undefined' ? `${window.location.origin}/live/${match.shareId}` : (match.shareUrl ?? '');

  const [team, setTeam] = useState<TeamKey>('A');
  const [newName, setNewName] = useState('');
  const [bowlerId, setBowlerId] = useState('');
  const [bowlerName, setBowlerName] = useState('');
  useEffect(() => { if (view === 'bowler') { setBowlerId(''); setBowlerName(''); } }, [view]);
  const [reason, setReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [overs, setOvers] = useState(match.overs);
  const [vibrate, setVibrate] = useState(true);
  const [removeId, setRemoveId] = useState<string | null>(null);
  useEffect(() => { setRemoveId(null); }, [team, view]);
  const [outId, setOutId] = useState('');
  const [inId, setInId] = useState('');
  const [inName, setInName] = useState('');
  useEffect(() => { if (view === 'batsman') { setOutId(''); setInId(''); setInName(''); } }, [view]);
  const byName = usesNameInput(match);
  const batKey: TeamKey = match.innings[match.currentInnings - 1]?.battingTeam ?? 'A';
  useEffect(() => { setVibrate(hapticsOn()); }, [open]);
  useEffect(() => { if (view === 'overs') setOvers(match.overs); }, [view, match.overs]);
  // the innings being played must keep at least one ball: fewer overs than already bowled is not allowed
  const bowledBalls = match.innings.find((i) => i.status === 'in_progress')?.legalBalls ?? 0;
  const minOvers = Math.floor(bowledBalls / 6) + 1;

  const Item = ({ icon: Icon, label, onClick, tone }: { icon: typeof Link2; label: string; onClick: () => void; tone?: 'danger' }) => (
    <button onClick={onClick} className={cn('flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left font-medium hover:bg-accent', tone === 'danger' && 'text-destructive')}>
      <Icon className="size-5 shrink-0" />
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </button>
  );

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast.success('Link copied'); } catch { toast.error('Could not copy. Select the link and copy it by hand.'); }
  };
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: match.title, text: 'Watch this match live', url: link }); } catch { /* cancelled */ } }
    else void copy();
  };

  const bowlingKey: TeamKey | null = match.live ? (match.live.battingTeamName === match.teams.A.name ? 'B' : 'A') : null;
  const bowlingPlayers = bowlingKey ? match.teams[bowlingKey].players : [];
  // "No, skip" matches: bowlers already added in this team, for a quick tap (never the unnamed Player 1, Player 2...)
  const bowlKey: TeamKey = batKey === 'A' ? 'B' : 'A';
  const bowlerChips = namedPlayers(match, bowlKey).filter((n) => n.toLowerCase() !== (match.live?.bowler?.name ?? '').toLowerCase());

  return (
    <Sheet open={open} onOpenChange={close} title={TITLES[view]}>
      <div className="pb-2">
        {view === 'menu' && (
          <div className="-mx-2">
            <Item icon={Share2} label="Share live scoreboard" onClick={() => setView('share')} />
            <Link href={`/match/${match.id}/scorecard`} className="flex items-center gap-3 rounded-lg px-2 py-3 font-medium hover:bg-accent">
              <FileText className="size-5" /><span className="flex-1">Full scorecard</span><ChevronRight className="size-4 text-muted-foreground" />
            </Link>
            <Item icon={Users} label="Players: rename or add" onClick={() => setView('players')} />
            {!finished && <Item icon={Timer} label={`Change overs (now ${match.overs})`} onClick={() => setView('overs')} />}
            {live && live.striker && <Item icon={UserCog} label="Change batsman (wrong player or retired)" onClick={() => setView('batsman')} />}
            {live && <Item icon={ArrowLeftRight} label="Change bowler mid-over" onClick={() => setView('bowler')} />}
            {live && <Item icon={Flag} label="End innings (declared or time up)" onClick={() => setView('end')} />}
            {!finished && <Item icon={Ban} label="Abandon match" onClick={() => setView('abandon')} tone="danger" />}
            {hapticsSupported() && (
              <button
                onClick={() => { const next = !vibrate; setVibrate(next); setHaptics(next); }}
                role="switch"
                aria-checked={vibrate}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left font-medium hover:bg-accent"
              >
                <Vibrate className="size-5 shrink-0" />
                <span className="flex-1">Vibrate when data is saved</span>
                <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', vibrate ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>{vibrate ? 'On' : 'Off'}</span>
              </button>
            )}
            <Item icon={Trash2} label="Delete match" onClick={() => setView('delete')} tone="danger" />
          </div>
        )}

        {view === 'share' && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Anyone with this link can watch the score update live. They cannot change anything.</p>
            <div className="flex items-center gap-2 rounded-lg border bg-background p-3 text-sm"><Link2 className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 break-all">{link}</span></div>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => void copy()}><Copy /> Copy link</Button>
              <Button onClick={() => void share()}><Share2 /> Share</Button>
            </div>
            <div className="space-y-2 border-t pt-4">
              <Button variant="outline" className="w-full" disabled={busy} onClick={() => void run(() => api.updateMatch(match.id, { isPublic: !match.isPublic }), match.isPublic ? 'Live link turned off' : 'Live link turned on')}>
                {match.isPublic ? 'Turn live link off' : 'Turn live link on'}
              </Button>
              <Button variant="ghost" className="w-full" disabled={busy} onClick={() => void run(() => api.regenerateShare(match.id), 'New link created. The old link stopped working.')}>Create a new link</Button>
            </div>
          </div>
        )}

        {view === 'players' && (
          <div className="space-y-4">
            <Segmented<TeamKey> value={team} onChange={setTeam} options={[{ value: 'A', label: match.teams.A.name }, { value: 'B', label: match.teams.B.name }]} />
            <div className="space-y-2">
              {match.teams[team].players.map((p) => {
                // the batsmen at the crease and the bowler cannot be removed; the server also protects anyone who played
                const atWork = [match.live?.striker?.playerId, match.live?.nonStriker?.playerId, match.live?.bowler?.playerId].includes(p.id);
                const tooFew = match.teams[team].players.length <= 2;
                return (
                  <div key={p.id + p.name} className="flex items-center gap-2">
                    <UserPen className="size-4 shrink-0 text-muted-foreground" />
                    {removeId === p.id ? (
                      <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
                        <span className="min-w-0 truncate text-sm font-medium">Remove {p.name}?</span>
                        <div className="flex shrink-0 gap-2">
                          <Button size="sm" variant="outline" onClick={() => setRemoveId(null)}>Keep</Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            loading={busy}
                            onClick={async () => { await run(() => api.removePlayer(match.id, p.id), 'Player removed'); setRemoveId(null); }}
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <Input
                          aria-label={`Rename ${p.name}`}
                          defaultValue={p.name}
                          maxLength={60}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v && v !== p.name) void run(() => api.renamePlayer(match.id, p.id, v), 'Name saved');
                            else e.target.value = p.name;
                          }}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                          aria-label={`Remove ${p.name}`}
                          title={atWork ? 'Playing right now' : tooFew ? 'A team needs at least 2 players' : 'Remove player'}
                          disabled={busy || atWork || tooFew}
                          onClick={() => setRemoveId(p.id)}
                        >
                          <Trash2 />
                        </Button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2 border-t pt-4">
              <Input aria-label="New player name" value={newName} maxLength={60} placeholder="New player name (optional)" onChange={(e) => setNewName(e.target.value)} />
              <Button disabled={busy || match.teams[team].players.length >= 25} onClick={async () => { const r = await run(() => api.addPlayer(match.id, team, newName.trim()), 'Player added'); if (r) setNewName(''); }}>Add</Button>
            </div>
          </div>
        )}

        {view === 'bowler' && match.live && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Use this when the bowler is injured and someone else finishes the over.</p>
            {byName ? (
              <div>
                <Label htmlFor="midname">New bowler name</Label>
                <Input id="midname" value={bowlerName} maxLength={60} autoComplete="off" autoCapitalize="words" list="mid-names" placeholder="Type the bowler name" onChange={(e) => setBowlerName(e.target.value)} />
                <datalist id="mid-names">{bowlerChips.map((n) => <option key={n} value={n} />)}</datalist>
                {bowlerChips.length > 0 && (
                  <div className="mt-3">
                    <div className="mb-1.5 text-xs text-muted-foreground">Already added in this team</div>
                    <div className="flex flex-wrap gap-2">
                      {bowlerChips.map((n) => (
                        <button
                          key={n}
                          onClick={() => setBowlerName(n)}
                          aria-pressed={bowlerName.trim().toLowerCase() === n.toLowerCase()}
                          className={cn('rounded-full border px-3 py-1.5 text-sm font-semibold', bowlerName.trim().toLowerCase() === n.toLowerCase() ? 'border-primary bg-primary/15 text-primary' : 'bg-card hover:bg-accent')}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <Label htmlFor="mid">New bowler</Label>
                <Select id="mid" value={bowlerId} onChange={(e) => setBowlerId(e.target.value)}>
                  <option value="">Select a player</option>
                  {bowlingPlayers.filter((p) => p.id !== match.live?.bowler?.playerId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </div>
            )}
            <Button
              size="lg"
              className="w-full"
              disabled={byName ? !cleanName(bowlerName) : !bowlerId}
              loading={busy}
              onClick={async () => {
                const r = await run(async () => {
                  let id = bowlerId;
                  if (byName) {
                    if (cleanName(bowlerName).toLowerCase() === (match.live?.bowler?.name ?? '').toLowerCase()) {
                      throw new ApiError(400, `${match.live?.bowler?.name} is already bowling.`);
                    }
                    markNameInput(match.id);
                    id = (await resolvePlayer(match.id, match, bowlKey, bowlerName)).id;
                  }
                  return api.setBowler(match.id, id, true);
                }, 'Bowler changed');
                if (r) close(false);
              }}
            >
              Done
            </Button>
          </div>
        )}

        {view === 'batsman' && match.live && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Picked the wrong player, or a batsman retired hurt? Choose who leaves the crease and who comes in. The runs already scored stay with the batsman who left, and he is not out.
            </p>
            <div>
              <Label>Who leaves the crease?</Label>
              <div className="grid grid-cols-2 gap-2.5">
                {[match.live.striker, match.live.nonStriker].map((b) => b && (
                  <button
                    key={b.playerId}
                    aria-pressed={outId === b.playerId}
                    onClick={() => setOutId(b.playerId)}
                    className={cn('rounded-lg border p-3 text-left', outId === b.playerId ? 'border-primary bg-primary/15' : 'bg-card hover:bg-accent')}
                  >
                    <div className="truncate font-semibold">{b.name}</div>
                    <div className="text-xs text-muted-foreground">{b.onStrike || b.playerId === match.live?.striker?.playerId ? 'On strike' : 'Non-striker'} · {b.runs} ({b.balls})</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="newbat">Who comes in?</Label>
              {byName ? (
                <>
                  <Input id="newbat" value={inName} maxLength={60} autoComplete="off" autoCapitalize="words" list="replace-names" placeholder="Type the batsman name" onChange={(e) => setInName(e.target.value)} />
                  <datalist id="replace-names">{namedPlayers(match, batKey).map((n) => <option key={n} value={n} />)}</datalist>
                </>
              ) : (
                <Select id="newbat" value={inId} onChange={(e) => setInId(e.target.value)}>
                  <option value="">Select a batsman</option>
                  {match.live.availableBatsmen.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              )}
            </div>
            <Button
              size="lg"
              className="w-full"
              disabled={!outId || (byName ? !cleanName(inName) : !inId)}
              loading={busy}
              onClick={async () => {
                const r = await run(async () => {
                  let playerId = inId;
                  if (byName) {
                    markNameInput(match.id);
                    const resolved = await resolvePlayer(match.id, match, batKey, inName);
                    playerId = resolved.id;
                  }
                  return api.replaceBatsman(match.id, outId, playerId);
                }, 'Batsman changed');
                if (r) close(false);
              }}
            >
              Change batsman
            </Button>
          </div>
        )}

        {view === 'overs' && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Rain or less light? Shorten the match, or play longer. Everyone watching the live link sees the new overs straight away.
            </p>
            <div className="flex items-center justify-between rounded-lg border bg-background p-3">
              <Button variant="secondary" size="icon" aria-label="Fewer overs" disabled={overs <= minOvers} onClick={() => setOvers((o) => Math.max(minOvers, o - 1))}><Minus /></Button>
              <div className="text-center">
                <div className="num text-5xl font-bold leading-none">{overs}</div>
                <div className="mt-1 text-xs text-muted-foreground">overs each innings</div>
              </div>
              <Button variant="secondary" size="icon" aria-label="More overs" disabled={overs >= 50} onClick={() => setOvers((o) => Math.min(50, o + 1))}><Plus /></Button>
            </div>
            {match.status === 'live' && match.live && (
              <p className="text-xs text-muted-foreground">Bowled so far: {match.live.overs} overs, so the lowest you can pick is {minOvers}. A chase target is not recalculated.</p>
            )}
            <Button
              size="lg"
              className="w-full"
              disabled={overs === match.overs}
              loading={busy}
              onClick={async () => { const r = await run(() => api.updateMatch(match.id, { overs }), `Overs changed to ${overs}`); if (r) setView('menu'); }}
            >
              Save {overs} overs
            </Button>
          </div>
        )}

        {view === 'end' && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">The innings closes with the score as it stands.</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setView('menu')}>Keep playing</Button>
              <Button variant="destructive" className="flex-1" loading={busy} onClick={async () => { const r = await run(() => api.endInnings(match.id), 'Innings ended'); if (r) close(false); }}>End innings</Button>
            </div>
          </div>
        )}

        {view === 'abandon' && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">The match is saved as abandoned with no winner.</p>
            <div>
              <Label htmlFor="reason">Reason (optional)</Label>
              <Input id="reason" value={reason} maxLength={120} placeholder="Rain, bad light, ground closed" onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setView('menu')}>Keep playing</Button>
              <Button variant="destructive" className="flex-1" loading={busy} onClick={async () => { const r = await run(() => api.abandon(match.id, reason.trim() || undefined), 'Match abandoned'); if (r) close(false); }}>Abandon match</Button>
            </div>
          </div>
        )}

        {view === 'delete' && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{match.title} and every ball of its scoring will be removed. This cannot be undone.</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setView('menu')}>Keep match</Button>
              <Button variant="destructive" className="flex-1" loading={deleting} onClick={async () => {
                setDeleting(true);
                try { await api.deleteMatch(match.id); toast.success('Match deleted'); onDeleted(); }
                catch (e) { toast.error(e instanceof Error ? e.message : 'Could not delete the match.'); setDeleting(false); }
              }}>Delete match</Button>
            </div>
          </div>
        )}

        {view !== 'menu' && view !== 'end' && view !== 'abandon' && view !== 'delete' && (
          <Button variant="ghost" className="mt-3 w-full" onClick={() => setView('menu')}>Back to options</Button>
        )}
      </div>
    </Sheet>
  );
}
