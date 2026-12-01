import { firebaseAuth } from './firebase';
import type {
  BallInput, CreateMatchInput, InningsScorecard, ListMeta, MatchSnapshot, MatchSummary,
  PublicMatch, TeamKey, UserProfile,
} from './types';

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
  /** The phone had no connection: the request may not have reached the server. */
  get isNetwork() { return this.status === 0; }
}

interface Options { method?: string; body?: unknown; auth?: boolean }
interface Envelope<T> { success: boolean; message: string; data: T; meta?: ListMeta; code?: string }

async function token(force = false) {
  const user = firebaseAuth().currentUser;
  return user ? user.getIdToken(force) : null;
}

async function call<T>(path: string, { method = 'GET', body, auth = true }: Options = {}, retry = true): Promise<Envelope<T>> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const t = await token(!retry);
    if (!t) throw new ApiError(401, 'Please sign in first', 'NO_TOKEN');
    headers.Authorization = `Bearer ${t}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.', 'NETWORK');
  }

  let json: Envelope<T> | null = null;
  try { json = (await res.json()) as Envelope<T>; } catch { /* empty body */ }

  if (res.status === 401 && auth && retry) return call<T>(path, { method, body, auth }, false);
  if (!res.ok || !json || json.success === false) {
    throw new ApiError(res.status, json?.message || 'Something went wrong. Please try again.', json?.code);
  }
  return json;
}

const get = async <T,>(path: string, auth = true) => (await call<T>(path, { auth })).data;
const send = async <T,>(method: string, path: string, body?: unknown) => (await call<T>(path, { method, body: body ?? {} })).data;

export const api = {
  syncUser: () => send<UserProfile>('POST', '/users/sync'),
  updateMe: (name: string) => send<UserProfile>('PATCH', '/users/me', { name }),

  createMatch: (body: CreateMatchInput) => send<MatchSnapshot>('POST', '/matches', body),
  listMatches: async (params: { status?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params.status) q.set('status', params.status);
    q.set('page', String(params.page ?? 1));
    q.set('limit', String(params.limit ?? 20));
    const r = await call<MatchSummary[]>(`/matches?${q.toString()}`);
    return { items: r.data, meta: r.meta as ListMeta };
  },
  getMatch: (id: string) => get<MatchSnapshot>(`/matches/${id}`),
  getScorecard: (id: string) => get<InningsScorecard[]>(`/matches/${id}/scorecard`),
  updateMatch: (id: string, body: Record<string, unknown>) => send<MatchSnapshot>('PATCH', `/matches/${id}`, body),
  deleteMatch: (id: string) => send<null>('DELETE', `/matches/${id}`),
  regenerateShare: (id: string) => send<MatchSnapshot>('POST', `/matches/${id}/share/regenerate`),

  addPlayer: (id: string, team: TeamKey, name?: string) => send<MatchSnapshot>('POST', `/matches/${id}/teams/${team}/players`, { name: name || null }),
  renamePlayer: (id: string, playerId: string, name: string) => send<MatchSnapshot>('PATCH', `/matches/${id}/players/${playerId}`, { name }),

  toss: (id: string, body: { mode: 'app' | 'manual'; wonBy?: TeamKey; decision?: 'bat' | 'bowl' }) => send<MatchSnapshot>('POST', `/matches/${id}/toss`, body),
  tossDecision: (id: string, decision: 'bat' | 'bowl') => send<MatchSnapshot>('POST', `/matches/${id}/toss/decision`, { decision }),
  // start: (id: string, body: { striker: string; nonStriker: string; bowler: string }) => send<MatchSnapshot>('POST', `/matches/${id}/start`, body),
  // nextInnings: (id: string, body: { striker: string; nonStriker: string; bowler: string }) => send<MatchSnapshot>('POST', `/matches/${id}/innings/next`, body),

start: (id: string, body: { striker: string; nonStriker?: string; bowler: string }) => send<MatchSnapshot>('POST', `/matches/${id}/start`, body),
nextInnings: (id: string, body: { striker: string; nonStriker?: string; bowler: string }) => send<MatchSnapshot>('POST', `/matches/${id}/innings/next`, body),

  addBall: (id: string, body: BallInput) => send<MatchSnapshot>('POST', `/matches/${id}/balls`, body),
  correctLast: (id: string, body: BallInput) => send<MatchSnapshot>('PUT', `/matches/${id}/balls/last`, body),
  undoLast: (id: string) => send<MatchSnapshot>('DELETE', `/matches/${id}/balls/last`),
  setBatsman: (id: string, playerId: string) => send<MatchSnapshot>('POST', `/matches/${id}/batsman`, { playerId }),
  setBowler: (id: string, playerId: string, midOver = false) => send<MatchSnapshot>('POST', `/matches/${id}/bowler`, { playerId, midOver }),
  swapStrike: (id: string) => send<MatchSnapshot>('POST', `/matches/${id}/swap-strike`),
  endInnings: (id: string) => send<MatchSnapshot>('POST', `/matches/${id}/end-innings`),
  abandon: (id: string, reason?: string) => send<MatchSnapshot>('POST', `/matches/${id}/abandon`, reason ? { reason } : {}),

  publicMatch: (shareId: string) => get<PublicMatch>(`/public/matches/${shareId}`, false),
};
