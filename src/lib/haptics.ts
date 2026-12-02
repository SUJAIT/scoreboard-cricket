export type Buzz = 'tap' | 'success' | 'boundary' | 'wicket' | 'error';

const KEY = 'fajr:haptics';

// milliseconds: a short tap, a firm pulse, and distinct patterns the umpire can feel without looking
const PATTERNS: Record<Buzz, number | number[]> = {
  tap: 12,
  success: 35,
  boundary: [40, 40, 40],
  wicket: [90, 50, 90],
  error: [70, 60, 70, 60, 70],
};

/** Android phones vibrate; iPhones and desktops do not support it. */
export const hapticsSupported = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export const hapticsOn = () => {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
};

export function buzz(kind: Buzz = 'success') {
  if (!hapticsSupported() || !hapticsOn()) return;
  try { navigator.vibrate(PATTERNS[kind]); } catch { /* blocked by the browser: ignore */ }
}

export function setHaptics(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  if (on) buzz('success');
}
