import { firebaseAuth } from './firebase';
import type { ListMeta } from './types';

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

interface Options { method?: string; body?: unknown; auth?: boolean; timeoutMs?: number }
interface Envelope<T> { success: boolean; message: string; data: T; meta?: ListMeta; code?: string }

async function token(force = false) {
  const user = firebaseAuth().currentUser;
  return user ? user.getIdToken(force) : null;
}

export async function call<T>(path: string, { method = 'GET', body, auth = true, timeoutMs = 20000 }: Options = {}, retry = true): Promise<Envelope<T>> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const t = await token(!retry);
    if (!t) throw new ApiError(401, 'Please sign in first', 'NO_TOKEN');
    headers.Authorization = `Bearer ${t}`;
  }

  // a weak signal can hang for minutes: give up after a while so the phone can keep the action and retry
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: controller.signal });
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.', 'NETWORK');
  } finally {
    clearTimeout(timer);
  }

  let json: Envelope<T> | null = null;
  try { json = (await res.json()) as Envelope<T>; } catch { /* empty body */ }

  if (res.status === 401 && auth && retry) return call<T>(path, { method, body, auth, timeoutMs }, false);
  if (!res.ok || !json || json.success === false) {
    throw new ApiError(res.status, json?.message || 'Something went wrong. Please try again.', json?.code);
  }
  return json;
}

export const get = async <T,>(path: string, auth = true) => (await call<T>(path, { auth })).data;
export const send = async <T,>(method: string, path: string, body?: unknown) => (await call<T>(path, { method, body: body ?? {} })).data;

