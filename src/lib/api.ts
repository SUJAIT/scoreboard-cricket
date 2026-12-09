import type {
  BallInput, CreateMatchInput, InningsScorecard, ListMeta, MatchSnapshot, MatchSummary,
  PublicMatch, TeamKey, UserProfile,
} from './types';
 
import { local } from './offline/local';
import { forget, hasWaiting, localScorecards, openMatch, passThrough, perform } from './offline/store';
import { ApiError, call, get, send } from './http';

export { ApiError, API_BASE } from './http';

type Openers = { striker: string; nonStriker?: string; bowler: string };
/** what the server and the phone need for a ball (the id of the tap is created on the phone) */
const ballOf = (b: BallInput) => ({ runs: b.runs, extra: b.extra, ...(b.boundary === false ? { boundary: false } : {}), wicket: b.wicket ?? null });

export const api = {
  syncUser: () => send<UserProfile>('POST', '/users/sync'),
  updateMe: (name: string) => send<UserProfile>('PATCH', '/users/me', { name }),

  createMatch: (body: CreateMatchInput) => send <MatchSnapshot>('POST', '/matches', body),
  listMatches: async (params: { status?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params.status) q.set('status', params.status);
    q.set('page', String(params.page ?? 1));
    q.set('limit', String(params.limit ?? 20));
    const r = await call<MatchSummary[]>(`/matches?${q.toString()}`);
    return { items: r.data, meta: r.meta as ListMeta };
  },
  getMatch: (id: string) => openMatch(id),
  getScorecard: async (id: string) => {
    // scores still waiting to sync are not on the server yet: build the card from the phone's copy
    if (hasWaiting(id)) return localScorecards(id) ?? get<InningsScorecard[]>(`/matches/${id}/scorecard`);
    try {
      return await get<InningsScorecard[]>(`/matches/${id}/scorecard`);
    } catch (e) {
      const saved = e instanceof ApiError && e.isNetwork ? localScorecards(id) : null;
      if (saved) return saved;
      throw e;
    }
  },
  updateMatch: (id: string, body: Record<string, unknown>) => passThrough(id, () => send<MatchSnapshot>('PATCH', `/matches/${id}`, body)),
  deleteMatch: async (id: string) => { const r = await passThrough(id, () => send<null>('DELETE', `/matches/${id}`), false); forget(id); return r; },
  regenerateShare: (id: string) => passThrough(id, () => send<MatchSnapshot>('POST', `/matches/${id}/share/regenerate`)),

  addPlayer: (id: string, team: TeamKey, name?: string) => passThrough(id, () => send<MatchSnapshot>('POST', `/matches/${id}/teams/${team}/players`, { name: name || null })),
  removePlayer: (id: string, playerId: string) => passThrough(id, () => send<MatchSnapshot>('DELETE', `/matches/${id}/players/${playerId}`)),
  renamePlayer: (id: string, playerId: string, name: string) => perform(id, 'rename', { playerId, name }, (s) => local.rename(s, playerId, name)),

  toss: (id: string, body: { mode: 'app' | 'manual'; wonBy?: TeamKey; decision?: 'bat' | 'bowl' }) => {
    // the coin is flipped on the phone and sent along, so the server records the very same toss
    const payload = { ...body, ...(body.mode === 'app' ? { coin: Math.random() < 0.5 ? 'heads' : 'tails' } : {}) } as typeof body & { coin?: 'heads' | 'tails' };
    return perform(id, 'toss', payload, (s) => local.toss(s, payload));
  },
  tossDecision: (id: string, decision: 'bat' | 'bowl') => perform(id, 'tossDecision', { decision }, (s) => local.tossDecision(s, decision)),
  start: (id: string, body: Openers) => perform(id, 'start', body, (s) => local.start(s, body)),
  nextInnings: (id: string, body: Openers) => perform(id, 'nextInnings', body, (s) => local.nextInnings(s, body)),

  addBall: (id: string, body: BallInput) => perform(id, 'ball', ballOf(body), (s, opId) => local.addBall(s, ballOf(body), opId)),
  correctLast: (id: string, body: BallInput) => perform(id, 'correct', ballOf(body), (s, opId) => local.correct(s, ballOf(body), opId)),
  undoLast: (id: string) => perform(id, 'undo', undefined, (s) => local.undo(s)),
  setBatsman: (id: string, playerId: string) => perform(id, 'batsman', { playerId }, (s) => local.setBatsman(s, playerId)),
  replaceBatsman: (id: string, outPlayerId: string, inPlayerId: string) => passThrough(id, () => send<MatchSnapshot>('POST', `/matches/${id}/batsman/replace`, { outPlayerId, inPlayerId })),
  setBowler: (id: string, playerId: string, midOver = false) => perform(id, 'bowler', { playerId, midOver }, (s) => local.setBowler(s, playerId, midOver)),
  swapStrike: (id: string) => perform(id, 'swap', undefined, (s) => local.swapStrike(s)),
  endInnings: (id: string) => passThrough(id, () => send<MatchSnapshot>('POST', `/matches/${id}/end-innings`)),
  abandon: (id: string, reason?: string) => passThrough(id, () => send<MatchSnapshot>('POST', `/matches/${id}/abandon`, reason ? { reason } : {})),

  publicMatch: (shareId: string) => get<PublicMatch>(`/public/matches/${shareId}`, false),
};
