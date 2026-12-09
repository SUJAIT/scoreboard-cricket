/**
 * Offline-first saving. Every scoring action is applied on the phone FIRST (instant, works with no signal),
 * saved in the phone's storage, and sent to the server in order whenever there is internet.
 * The server is the final authority: after each sync the phone checks it agrees, and if not it takes the server's copy.
 */
import { toast } from 'sonner';
import { ApiError, call, get } from '../http';
import type { InningsScorecard, MatchSnapshot } from '../types';
import { newClientId } from '../utils';
import { AppError } from './engine';
import { snapshotOf, type LocalState } from './local';
import { buildScorecards } from './scorecard';
import type { IMatch, RawBall } from './raw';

export type OpType = 'toss' | 'tossDecision' | 'start' | 'nextInnings' | 'ball' | 'correct' | 'undo' | 'swap' | 'batsman' | 'bowler' | 'rename';
export interface Op { opId: string; type: OpType; payload?: Record<string, unknown> }
interface Saved { state: LocalState; outbox: Op[] }
interface RawState { match: IMatch; balls: RawBall[] }

const PREFIX = 'fajr:offline:';
const mem = new Map<string, Saved>();
const loading = new Map<string, Promise<Saved>>();
const flushing = new Set<string>();
const unreachable = new Set<string>(); // the last sync attempt could not reach the server
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
const statusListeners = new Map<string, Set<() => void>>();
const snapshotListeners = new Map<string, Set<(s: MatchSnapshot) => void>>();

const hasWindow = () => typeof window !== 'undefined';
const toSnap = (state: LocalState) => snapshotOf(state) as unknown as MatchSnapshot;

// ---------------- storage ----------------
function read(id: string): Saved | null {
  const cached = mem.get(id);
  if (cached) return cached;
  if (!hasWindow()) return null;
  try {
    const raw = localStorage.getItem(PREFIX + id);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    mem.set(id, saved);
    return saved;
  } catch {
    return null;
  }
}

function write(id: string, saved: Saved) {
  mem.set(id, saved);
  try { localStorage.setItem(PREFIX + id, JSON.stringify(saved)); } catch { /* storage full: the copy in memory still works */ }
}

export function forget(id: string) {
  mem.delete(id);
  try { localStorage.removeItem(PREFIX + id); } catch { /* ignore */ }
  notify(id);
}

// ---------------- listeners ----------------
function notify(id: string) {
  statusListeners.get(id)?.forEach((fn) => fn());
}
function publish(id: string) {
  const saved = read(id);
  if (saved) snapshotListeners.get(id)?.forEach((fn) => fn(toSnap(saved.state)));
}

export const subscribeStatus = (id: string, fn: () => void) => {
  if (!statusListeners.has(id)) statusListeners.set(id, new Set());
  statusListeners.get(id)!.add(fn);
  return () => { statusListeners.get(id)?.delete(fn); };
};
export const subscribeSnapshot = (id: string, fn: (s: MatchSnapshot) => void) => {
  if (!snapshotListeners.has(id)) snapshotListeners.set(id, new Set());
  snapshotListeners.get(id)!.add(fn);
  return () => { snapshotListeners.get(id)?.delete(fn); };
};

export interface OutboxStatus { pending: number; syncing: boolean; offline: boolean }
export function status(id: string): OutboxStatus {
  const pending = read(id)?.outbox.length ?? 0;
  const noNetwork = hasWindow() && navigator.onLine === false;
  return { pending, syncing: flushing.has(id), offline: noNetwork || unreachable.has(id) };
}

// ---------------- loading the copy on the phone ----------------
const rawOf = async (id: string) => get<RawState>(`/matches/${id}/state`);

async function ensure(id: string): Promise<Saved> {
  const have = read(id);
  if (have) return have;
  let p = loading.get(id);
  if (!p) {
    p = rawOf(id)
      .then((st) => {
        const saved: Saved = { state: { match: st.match, balls: st.balls }, outbox: [] };
        write(id, saved);
        return saved;
      })
      .catch((e) => {
        if (e instanceof ApiError && e.isNetwork) {
          throw new ApiError(0, 'This match is not saved on this phone yet. Connect to the internet once to load it.', 'NOT_CACHED');
        }
        throw e;
      })
      .finally(() => loading.delete(id));
    loading.set(id, p);
  }
  return p;
}

/** Replace the phone's copy with the server's, unless the phone has newer actions waiting. */
async function refreshBase(id: string) {
  const st = await rawOf(id);
  const cur = read(id);
  if (cur && cur.outbox.length > 0) return;
  write(id, { state: { match: st.match, balls: st.balls }, outbox: [] });
  publish(id);
}

/** Opening a match: the server's snapshot, and a fresh copy for the phone. With no signal: the phone's copy. */
export async function openMatch(id: string): Promise<MatchSnapshot> {
  const have = read(id);
  if (have && have.outbox.length > 0) {
    void flush(id);
    return toSnap(have.state);
  }
  try {
    const snap = await get<MatchSnapshot>(`/matches/${id}`);
    void refreshBase(id).catch(() => { /* the copy is fetched again on the first action */ });
    unreachable.delete(id);
    return snap;
  } catch (e) {
    if (e instanceof ApiError && e.isNetwork && have) return toSnap(have.state);
    throw e;
  }
}

/** Full scorecard from the phone's copy (used while scores are still waiting to sync, or with no signal). */
export function localScorecards(id: string): InningsScorecard[] | null {
  const saved = read(id);
  return saved ? (buildScorecards(saved.state.match, saved.state.balls) as unknown as InningsScorecard[]) : null;
}
export const hasWaiting = (id: string) => (read(id)?.outbox.length ?? 0) > 0;

/** Matches saved on this phone (for the home screen when there is no internet). */
export function savedMatches(): MatchSnapshot[] {
  if (!hasWindow()) return [];
  const out: MatchSnapshot[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PREFIX)) continue;
      const saved = read(key.slice(PREFIX.length));
      if (saved) out.push(toSnap(saved.state));
    }
  } catch { /* ignore */ }
  return out.sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
}

// ---------------- doing something ----------------
/** Apply an action on the phone now, keep it for the server, and return the new scoreboard at once. */
export async function perform(
  id: string,
  type: OpType,
  payload: Record<string, unknown> | undefined,
  apply: (state: LocalState, opId: string) => LocalState,
): Promise<MatchSnapshot> {
  const saved = await ensure(id);
  const opId = newClientId();
  let next: LocalState;
  try {
    next = apply(saved.state, opId);
  } catch (e) {
    if (e instanceof AppError) throw new ApiError(e.statusCode, e.message, e.code);
    throw e;
  }
  saved.state = next;
  saved.outbox.push({ opId, type, payload });
  write(id, saved);
  notify(id);
  void flush(id);
  return toSnap(next);
}

/** Things that must happen on the server (share link, overs, add or remove players...): saved scores go first. */
export async function passThrough<T>(id: string, fn: () => Promise<T>, refresh = true): Promise<T> {
  await flush(id);
  if ((read(id)?.outbox.length ?? 0) > 0) {
    throw new ApiError(0, 'You are offline. This needs internet. Your scores are saved on this phone and will sync later.', 'OFFLINE');
  }
  const result = await fn();
  if (refresh) void refreshBase(id).catch(() => { /* fetched again when needed */ });
  return result;
}

// ---------------- syncing ----------------
const fingerprint = (s: MatchSnapshot) =>
  JSON.stringify([
    s.status, s.pending, s.overs, s.result?.text ?? null,
    s.innings.map((i) => [i.runs, i.wickets, i.legalBalls, i.status]),
    s.live && [s.live.score, s.live.overs, s.live.striker?.playerId ?? null, s.live.nonStriker?.playerId ?? null, s.live.bowler?.playerId ?? null],
    s.teams.A.players.map((p) => p.name), s.teams.B.players.map((p) => p.name),
  ]);

function retryLater(id: string, ms = 6000) {
  if (!hasWindow() || retryTimers.has(id)) return;
  retryTimers.set(id, setTimeout(() => { retryTimers.delete(id); void flush(id); }, ms));
}

const inflight = new Map<string, Promise<void>>();

/** Send what is waiting. If a send is already running, wait for that one instead of starting another. */
export function flush(id: string): Promise<void> {
  const running = inflight.get(id);
  if (running) return running;
  const saved = read(id);
  if (!saved || saved.outbox.length === 0) return Promise.resolve();
  const p = doFlush(id, saved).finally(() => inflight.delete(id));
  inflight.set(id, p);
  return p;
}

async function doFlush(id: string, saved: Saved): Promise<void> {
  flushing.add(id);
  notify(id);
  try {
    while (saved.outbox.length > 0) {
      const batch = saved.outbox.slice(0, 100);
      const res = await call<{ snapshot: MatchSnapshot; applied: string[] }>(`/matches/${id}/ops`, {
        method: 'POST',
        body: { ops: batch.map(({ opId, type, payload }) => ({ opId, type, payload })) },
        timeoutMs: 30000,
      });
      const done = new Set(res.data.applied);
      saved.outbox = saved.outbox.filter((o) => !done.has(o.opId));
      write(id, saved);
      unreachable.delete(id);
      notify(id);

      // all saved on the server: make sure the phone's copy shows exactly what the server calculated
      if (saved.outbox.length === 0 && fingerprint(res.data.snapshot) !== fingerprint(toSnap(saved.state))) {
        await refreshBase(id);
      }
    }
  } catch (e) {
    const err = e instanceof ApiError ? e : null;
    if (!err || err.isNetwork || err.status === 401 || err.status >= 500) {
      unreachable.add(id); // keep everything on the phone, try again soon
      retryLater(id);
    } else if (err.status === 403 || err.status === 404) {
      toast.error('This match is no longer available on the server.');
      forget(id);
    } else {
      // the server refused an action (a rule it enforces): go back to the server's version and tell the umpire
      toast.error(`${err.message}. Some offline scores could not be saved, so the match was reloaded from the server.`);
      try {
        const st = await rawOf(id);
        write(id, { state: { match: st.match, balls: st.balls }, outbox: [] });
        publish(id);
      } catch {
        retryLater(id);
      }
    }
  } finally {
    flushing.delete(id);
    notify(id);
  }
}

/** Try again for every match that still has actions waiting. */
export function flushAll() {
  if (!hasWindow()) return;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(PREFIX)) void flush(key.slice(PREFIX.length));
    }
  } catch { /* ignore */ }
}

if (hasWindow()) {
  window.addEventListener('online', () => { unreachable.clear(); flushAll(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flushAll(); });
  window.setInterval(flushAll, 15000);
  window.setTimeout(flushAll, 2500); // after the app opens: send anything saved when it was last closed
}
