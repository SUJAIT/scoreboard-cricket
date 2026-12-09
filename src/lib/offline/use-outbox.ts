'use client';
import { useEffect, useState } from 'react';
import { status, subscribeStatus, type OutboxStatus } from './store';

/** How many actions of this match are saved on the phone but not yet on the server, and whether the phone is offline. */
export function useOutbox(id: string): OutboxStatus {
  const [s, setS] = useState<OutboxStatus>({ pending: 0, syncing: false, offline: false });
  useEffect(() => {
    const update = () => setS(status(id));
    update();
    const off = subscribeStatus(id, update);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      off();
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, [id]);
  return s;
}
