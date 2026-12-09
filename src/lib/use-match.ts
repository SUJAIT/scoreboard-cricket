'use client';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api, ApiError } from './api';
import { buzz, type Buzz } from './haptics';
import { subscribeSnapshot } from './offline/store';
import type { MatchSnapshot } from './types';

export function useMatch(id: string) {
  const [match, setMatch] = useState<MatchSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setMatch(await api.getMatch(id));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load this match.');
    }
  }, [id]);

  useEffect(() => { void reload(); }, [reload]);

  // the server and the phone disagreed after a sync: show the server's version
  useEffect(() => subscribeSnapshot(id, setMatch), [id]);

  // coming back to the app (phone unlocked, tab switched): show what the server saved
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void reload(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  return { match, setMatch, error, reload };
}

export type SaveState = 'saved' | 'saving' | 'offline';

/** Runs one server action, keeps the screen on the fresh snapshot, and tells the umpire whether it is saved. */
export function useRunner(setMatch: (m: MatchSnapshot) => void) {
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('saved');

  const run = useCallback(
    async (fn: () => Promise<MatchSnapshot>, success?: string, feel: Buzz = 'success'): Promise<MatchSnapshot | null> => {
      setBusy(true);
      setSaveState('saving');
      try {
        const snap = await fn();
        setMatch(snap);
        setSaveState('saved');
        buzz(feel); // the phone confirms the data was saved
        if (success) toast.success(success);
        return snap;
      } catch (e) {
        const err = e instanceof ApiError ? e : null;
        setSaveState(err?.isNetwork ? 'offline' : 'saved');
        buzz('error');
        toast.error(err?.message ?? 'Something went wrong. Please try again.');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [setMatch],
  );

  return { run, busy, saveState };
}
