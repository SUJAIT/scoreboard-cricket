'use client';
import { useEffect } from 'react';

/** Lets the app open with no internet (production only, so development is never served from a cache). */
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => { /* not supported here: the app still works online */ });
  }, []);
  return null;
}
