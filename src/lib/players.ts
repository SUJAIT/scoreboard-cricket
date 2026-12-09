import { api } from './api';
import type { MatchSnapshot, Player, TeamKey } from './types';

/** The server creates a team with numbered players. A typed name takes over the next unused number. */
const PLACEHOLDER = /^Player \d+$/;
export const isPlaceholder = (name: string) => PLACEHOLDER.test(name);

export const cleanName = (raw: string) => raw.trim().replace(/\s+/g, ' ');

/** Names the umpire has already typed for a team (used as quick-pick chips). */
export function namedPlayers(match: MatchSnapshot, team: TeamKey): string[] {
  return match.teams[team].players.map((p) => p.name).filter((n) => !isPlaceholder(n));
}

/**
 * Turns a typed name into a player of the team: the same name again means the same player,
 * a new name uses a free numbered slot (renamed), and a full team grows by one player.
 */
export async function resolvePlayer(
  matchId: string,
  snapshot: MatchSnapshot,
  team: TeamKey,
  rawName: string,
): Promise<{ id: string; snapshot: MatchSnapshot }> {
  const name = cleanName(rawName);
  const players = snapshot.teams[team].players;

  const same = players.find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (same) return { id: same.id, snapshot };

  const free = players.find((p) => isPlaceholder(p.name));
  if (free) {
    const next = await api.renamePlayer(matchId, free.id, name);
    return { id: free.id, snapshot: next };
  }

  const next = await api.addPlayer(matchId, team, name);
  const list = next.teams[team].players;
  return { id: list[list.length - 1].id, snapshot: next };
}

/** Skip option: the next numbered player nobody is using yet (Player 1, Player 2, ...). */
export function autoPlayer(players: Player[], usedIds: string[] = []): Player | undefined {
  const free = players.filter((p) => !usedIds.includes(p.id));
  return free.find((p) => isPlaceholder(p.name)) ?? free[0];
}

/** Which team bats and which bowls in innings 1 or 2. */
export function sides(match: MatchSnapshot, innings: 1 | 2): { bat: TeamKey; bowl: TeamKey } {
  const first = (match.battingFirst ?? 'A') as TeamKey;
  const other: TeamKey = first === 'A' ? 'B' : 'A';
  return innings === 1 ? { bat: first, bowl: other } : { bat: other, bowl: first };
}

const FLAG = (matchId: string) => `fajr:name-input:${matchId}`;

/** "No, skip" matches: the umpire types names instead of choosing from lists. */
export function markNameInput(matchId: string) {
  try { localStorage.setItem(FLAG(matchId), '1'); } catch { /* storage unavailable */ }
}

/**
 * True when this match is scored by typing names (the "No, skip" answer, or nobody was named at all).
 * Matches made with "Yes, add players" use the dropdown lists.
 */
export function usesNameInput(match: MatchSnapshot): boolean {
  try { if (localStorage.getItem(FLAG(match.id)) === '1') return true; } catch { /* ignore */ }
  // no saved choice (a match started on another phone, or before this was remembered): mostly unnamed Player 1, Player 2... means names are typed
  const mostlyUnnamed = (t: { players: { name: string }[] }) =>
    t.players.length > 0 && t.players.filter((p) => isPlaceholder(p.name)).length * 2 >= t.players.length;
  return mostlyUnnamed(match.teams.A) || mostlyUnnamed(match.teams.B);
}
