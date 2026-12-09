/**
 * The server's scoring actions, run on the phone against a saved copy of the match.
 * Each action mirrors server/src/app/modules/scoring/scoring.service.ts and match.service.ts line by line,
 * so what the umpire sees offline is what the server will calculate when the phone syncs.
 * Every function returns a NEW state and never touches the old one: a rejected action changes nothing.
 */
import {
  AppError, checkInningsEnd, computeResult, isFreeHit, nextCrease, resolveDelivery, summarize,
  type Crease, type DeliveryInput, type Totals,
} from './engine';
import type { IInnings, IMatch, RawBall, TeamKey } from './raw';
import { buildSnapshot } from './scorecard';

export interface LocalState { match: IMatch; balls: RawBall[] }
export type BallInput = DeliveryInput;
export interface Openers { striker: string; nonStriker?: string | null; bowler: string }

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const otherTeam = (t: TeamKey): TeamKey => (t === 'A' ? 'B' : 'A');

/** Copy the state, apply the change, stamp the time. A thrown rule error leaves the original untouched. */
function mutate(state: LocalState, fn: (s: LocalState) => void): LocalState {
  const s = clone(state);
  fn(s);
  (s.match as unknown as { updatedAt: string }).updatedAt = new Date().toISOString();
  return s;
}

const inningsBalls = (s: LocalState, no: number) =>
  s.balls.filter((b) => b.inningsNo === no).sort((a, b) => a.seq - b.seq);

const liveInnings = (m: IMatch): IInnings => {
  if (m.status === 'innings_break') throw new AppError(409, 'Innings break: start the next innings first', 'INNINGS_BREAK');
  if (m.status !== 'live') throw new AppError(409, 'The match is not live', 'NOT_LIVE');
  const inn = m.innings[m.currentInnings - 1];
  if (!inn || inn.status !== 'in_progress') throw new AppError(409, 'This innings is finished', 'NOT_LIVE');
  return inn;
};

/** Totals are recomputed from the ball log; the crease is copied onto the innings when given. */
const syncInnings = (inn: IInnings, balls: RawBall[], crease?: Crease): Totals => {
  const t = summarize(balls);
  inn.runs = t.runs;
  inn.wickets = t.wickets;
  inn.legalBalls = t.legalBalls;
  inn.extras = t.extras;
  if (crease) {
    inn.striker = crease.striker;
    inn.nonStriker = crease.nonStriker;
    inn.bowler = crease.bowler;
    inn.lastOverBowler = crease.lastOverBowler;
  }
  return t;
};

const finishMatch = (m: IMatch) => {
  const [first, second] = m.innings;
  m.result = computeResult({
    overs: m.overs,
    firstTeam: first.battingTeam,
    first: { battingTeamName: m.teams[first.battingTeam].name, runs: first.runs },
    second: {
      battingTeamName: m.teams[second.battingTeam].name,
      battingTeam: second.battingTeam,
      runs: second.runs,
      wickets: second.wickets,
      legalBalls: second.legalBalls,
      battingPlayers: m.teams[second.battingTeam].players.length,
      target: second.target ?? first.runs + 1,
    },
  });
  m.status = 'completed';
};

const closeInnings = (m: IMatch, inn: IInnings, reason: NonNullable<IInnings['endReason']>) => {
  inn.status = 'completed';
  inn.endReason = reason;
  if (inn.no === 1) m.status = 'innings_break';
  else finishMatch(m);
};

const endIfNeeded = (m: IMatch, inn: IInnings, totals: Totals) => {
  const reason = checkInningsEnd({
    totals,
    overs: m.overs,
    battingPlayers: m.teams[inn.battingTeam].players.length,
    inningsNo: inn.no,
    target: inn.target,
  });
  if (reason) closeInnings(m, inn, reason);
};

/** Validates one delivery and stores it in the ball log. */
const applyBall = (s: LocalState, inn: IInnings, input: BallInput, clientId: string) => {
  const m = s.match;
  const balls = inningsBalls(s, inn.no);
  const last = balls[balls.length - 1];
  const freeHit = m.settings.freeHitOnNoBall && isFreeHit(balls);
  const crease: Crease = { striker: inn.striker, nonStriker: inn.nonStriker, bowler: inn.bowler, lastOverBowler: inn.lastOverBowler };

  const d = resolveDelivery(input, crease, freeHit);
  const legalBefore = balls.filter((b) => b.isLegal).length;
  const ball: RawBall = {
    match: String(m._id),
    inningsNo: inn.no,
    seq: (last?.seq ?? 0) + 1,
    over: Math.floor(legalBefore / 6),
    ballInOver: legalBefore % 6,
    striker: crease.striker as string,
    nonStriker: crease.nonStriker,
    bowler: crease.bowler as string,
    ...d,
    before: crease,
    clientId,
  };
  s.balls.push(ball);
  return { next: nextCrease(crease, d, legalBefore), all: [...balls, ball] };
};

/** Removes the newest ball and restores the exact state before it. */
const rollbackLast = (s: LocalState): RawBall => {
  const m = s.match;
  if (m.currentInnings === 0 || m.status === 'setup' || m.status === 'toss_done' || m.status === 'abandoned') {
    throw new AppError(409, 'No ball to undo');
  }
  let inn = m.innings[m.currentInnings - 1];

  // second innings opened but no ball bowled yet: go back to the first innings
  if (inn.no === 2 && !s.balls.some((b) => b.inningsNo === 2)) {
    m.innings.pop();
    m.currentInnings = 1;
    m.status = 'innings_break';
    inn = m.innings[0];
  }

  const mine = inningsBalls(s, inn.no);
  const last = mine[mine.length - 1];
  if (!last) throw new AppError(409, 'No ball to undo');
  s.balls = s.balls.filter((b) => b !== last);
  syncInnings(inn, mine.slice(0, -1), last.before);
  inn.status = 'in_progress';
  inn.endReason = null;
  m.status = 'live';
  m.currentInnings = inn.no;
  m.result = { winner: null, text: null };
  return last;
};

/** Opens innings `no` with the two openers and the opening bowler. */
const openInnings = (m: IMatch, no: 1 | 2, o: Openers) => {
  const battingTeam = no === 1 ? m.battingFirst! : otherTeam(m.battingFirst!);
  const bowlingTeam = otherTeam(battingTeam);
  const has = (team: TeamKey, pid: string) => m.teams[team].players.some((p) => p.id === pid);

  if (o.nonStriker && o.striker === o.nonStriker) throw new AppError(400, 'Pick two different batsmen');
  if (!has(battingTeam, o.striker) || (o.nonStriker && !has(battingTeam, o.nonStriker))) {
    throw new AppError(400, `Batsmen must be from ${m.teams[battingTeam].name}`);
  }
  if (!has(bowlingTeam, o.bowler)) throw new AppError(400, `The bowler must be from ${m.teams[bowlingTeam].name}`);

  m.innings.push({
    no,
    battingTeam,
    bowlingTeam,
    status: 'in_progress',
    striker: o.striker,
    nonStriker: o.nonStriker ?? null,
    bowler: o.bowler,
    lastOverBowler: null,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    target: no === 2 ? m.innings[0].runs + 1 : null,
    endReason: null,
  });
  m.currentInnings = no;
  m.status = 'live';
};

export const local = {
  /** coin is decided on the phone and sent along, so the server records the very same toss */
  toss(state: LocalState, p: { mode: 'app' | 'manual'; wonBy?: TeamKey; decision?: 'bat' | 'bowl' | null; coin?: 'heads' | 'tails' }) {
    return mutate(state, (s) => {
      const m = s.match;
      if (m.status !== 'setup' && m.status !== 'toss_done') throw new AppError(409, 'The toss is already done');
      let wonBy: TeamKey;
      let coin: 'heads' | 'tails' | null = null;
      if (p.mode === 'app') {
        coin = p.coin ?? 'heads';
        wonBy = coin === 'heads' ? 'A' : 'B'; // Team A calls heads
      } else {
        if (!p.wonBy) throw new AppError(400, 'Select the team that won the toss');
        wonBy = p.wonBy;
      }
      m.toss = { mode: p.mode, coin, wonBy, decision: p.decision ?? null };
      m.battingFirst = p.decision ? (p.decision === 'bat' ? wonBy : otherTeam(wonBy)) : null;
      m.status = p.decision ? 'toss_done' : 'setup';
    });
  },

  tossDecision(state: LocalState, decision: 'bat' | 'bowl') {
    return mutate(state, (s) => {
      const m = s.match;
      if (!m.toss.wonBy) throw new AppError(409, 'Do the toss first');
      if (m.status !== 'setup' && m.status !== 'toss_done') throw new AppError(409, 'The match has already started');
      m.toss.decision = decision;
      m.battingFirst = decision === 'bat' ? m.toss.wonBy : otherTeam(m.toss.wonBy);
      m.status = 'toss_done';
    });
  },

  start(state: LocalState, o: Openers) {
    return mutate(state, (s) => {
      if (s.match.status !== 'toss_done' || !s.match.battingFirst) throw new AppError(409, 'Finish the toss first');
      openInnings(s.match, 1, o);
    });
  },

  nextInnings(state: LocalState, o: Openers) {
    return mutate(state, (s) => {
      if (s.match.status !== 'innings_break') throw new AppError(409, 'The first innings is not finished yet');
      openInnings(s.match, 2, o);
    });
  },

  addBall(state: LocalState, input: BallInput, clientId: string) {
    return mutate(state, (s) => {
      const inn = liveInnings(s.match);
      if (s.balls.some((b) => b.clientId === clientId)) return; // same tap sent twice
      const { next, all } = applyBall(s, inn, input, clientId);
      const totals = syncInnings(inn, all, next);
      endIfNeeded(s.match, inn, totals);
    });
  },

  undo(state: LocalState) {
    return mutate(state, (s) => { rollbackLast(s); });
  },

  /** "Umpire made a wrong decision": replace the newest ball with the right one in one step. */
  correct(state: LocalState, input: BallInput, clientId: string) {
    return mutate(state, (s) => {
      rollbackLast(s);
      const inn = liveInnings(s.match);
      const { next, all } = applyBall(s, inn, input, clientId);
      const totals = syncInnings(inn, all, next);
      endIfNeeded(s.match, inn, totals);
    });
  },

  setBatsman(state: LocalState, playerId: string) {
    return mutate(state, (s) => {
      const m = s.match;
      const inn = liveInnings(m);
      if (inn.striker && inn.nonStriker) throw new AppError(409, 'No new batsman is needed right now');
      if (!m.teams[inn.battingTeam].players.some((p) => p.id === playerId)) {
        throw new AppError(400, `Pick a ${m.teams[inn.battingTeam].name} player`);
      }
      if (playerId === inn.striker || playerId === inn.nonStriker) throw new AppError(400, 'This batsman is already at the crease');
      if (s.balls.some((b) => b.inningsNo === inn.no && b.wicket?.playerOut === playerId)) {
        throw new AppError(409, 'This batsman is already out');
      }
      if (!inn.striker) inn.striker = playerId;
      else inn.nonStriker = playerId;
    });
  },

  setBowler(state: LocalState, playerId: string, midOver = false) {
    return mutate(state, (s) => {
      const m = s.match;
      const inn = liveInnings(m);
      if (!m.teams[inn.bowlingTeam].players.some((p) => p.id === playerId)) {
        throw new AppError(400, `Pick a ${m.teams[inn.bowlingTeam].name} player`);
      }
      const balls = inningsBalls(s, inn.no);
      const overIdx = Math.floor(inn.legalBalls / 6);
      const overStarted = balls.some((b) => b.over === overIdx);
      if (inn.bowler && overStarted && !midOver) {
        throw new AppError(409, 'The over is in progress. Use midOver to replace an injured bowler');
      }
      if (!midOver && playerId === inn.lastOverBowler) throw new AppError(409, 'The same bowler cannot bowl two overs in a row');
      const max = m.settings.maxOversPerBowler;
      if (max !== null && balls.filter((b) => b.bowler === playerId && b.isLegal).length >= max * 6) {
        throw new AppError(409, `A bowler can bowl at most ${max} over${max === 1 ? '' : 's'}`);
      }
      inn.bowler = playerId;
    });
  },

  swapStrike(state: LocalState) {
    return mutate(state, (s) => {
      const inn = liveInnings(s.match);
      if (!inn.striker || !inn.nonStriker) throw new AppError(409, 'Both batsmen must be at the crease');
      [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
    });
  },

  rename(state: LocalState, playerId: string, name: string) {
    return mutate(state, (s) => {
      const clean = name.trim().slice(0, 60);
      if (!clean) throw new AppError(400, 'A player name cannot be empty');
      const player = [...s.match.teams.A.players, ...s.match.teams.B.players].find((p) => p.id === playerId);
      if (!player) throw new AppError(404, 'Player not found');
      player.name = clean;
    });
  },
};

/** The same snapshot the server builds (live state, innings, pending steps). */
export function snapshotOf(state: LocalState, shareUrl?: string) {
  return buildSnapshot(state.match, state.balls, shareUrl);
}
