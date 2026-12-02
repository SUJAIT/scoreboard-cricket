export type TeamKey = 'A' | 'B';
export type MatchStatus = 'setup' | 'toss_done' | 'live' | 'innings_break' | 'completed' | 'abandoned';
export type Extra = 'none' | 'wide' | 'noball' | 'bye' | 'legbye';
export type WicketKind =
  | 'bowled' | 'caught' | 'lbw' | 'run_out' | 'stumped' | 'hit_wicket' | 'obstructing_field';
export type BallTone = 'dot' | 'runs' | 'boundary' | 'wide' | 'noball' | 'bye' | 'wicket';
export type PendingAction =
  | 'toss' | 'toss_decision' | 'start_match' | 'start_innings' | 'new_batsman' | 'new_bowler';

export interface Player { id: string; name: string }

export interface BallLabel {
  seq: number;
  over: number;
  label: string;
  tone: BallTone;
  totalRuns: number;
  isLegal: boolean;
  striker: string;
  bowler: string;
}

export interface BatterLine {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  howOut: string | null;
  onStrike?: boolean;
  atCrease?: boolean;
  /** left the crease without being out (retired hurt or replaced) */
  retired?: boolean;
}

export interface BowlerLine {
  playerId: string;
  name: string;
  overs: string;
  legalBalls: number;
  maidens: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
  economy: number;
}

export interface Extras { wides: number; noBalls: number; byes: number; legByes: number; total: number }

export interface InningsSummary {
  no: 1 | 2;
  battingTeam: TeamKey;
  battingTeamName: string;
  bowlingTeamName: string;
  status: 'in_progress' | 'completed';
  endReason: string | null;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target: number | null;
  extras: Extras;
}

export interface LiveState {
  inningsNo: 1 | 2;
  battingTeamName: string;
  bowlingTeamName: string;
  score: string;
  runs: number;
  wickets: number;
  overs: string;
  ballsLeft: number;
  runRate: number;
  projected: number | null;
  target: number | null;
  runsNeeded: number | null;
  requiredRate: number | null;
  striker: BatterLine | null;
  nonStriker: BatterLine | null;
  bowler: BowlerLine | null;
  lastOverBowler: string | null;
  thisOver: BallLabel[];
  overCompleted: boolean;
  lastBall: BallLabel | null;
  freeHit: boolean;
  partnership: { runs: number; balls: number };
  availableBatsmen: Player[];
  availableBowlers: Player[];
}

export interface Toss {
  mode: 'app' | 'manual' | null;
  coin: 'heads' | 'tails' | null;
  wonBy: TeamKey | null;
  decision: 'bat' | 'bowl' | null;
}

export interface MatchResult { winner: TeamKey | 'tie' | 'none' | null; text: string | null }

export interface MatchSnapshot {
  id: string;
  shareId: string;
  shareUrl: string | null;
  isPublic: boolean;
  title: string;
  venue: string | null;
  status: MatchStatus;
  overs: number;
  settings: { maxOversPerBowler: number | null; freeHitOnNoBall: boolean };
  teams: { A: { name: string; players: Player[] }; B: { name: string; players: Player[] } };
  toss: Toss;
  battingFirst: TeamKey | null;
  result: MatchResult;
  currentInnings: 0 | 1 | 2;
  innings: InningsSummary[];
  pending: PendingAction[];
  live: LiveState | null;
  updatedAt: string | null;
}

export interface InningsScorecard {
  no: 1 | 2;
  battingTeam: TeamKey;
  battingTeamName: string;
  bowlingTeamName: string;
  status: 'in_progress' | 'completed';
  endReason: string | null;
  target: number | null;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  extras: Extras;
  batting: BatterLine[];
  yetToBat: { playerId: string; name: string }[];
  bowling: BowlerLine[];
  fallOfWickets: { wicket: number; runs: number; overs: string; playerOut: string; name: string }[];
  overByOver: { over: number; bowler: string; runs: number; wickets: number; balls: BallLabel[] }[];
}

export interface PublicMatch extends MatchSnapshot { scorecards: InningsScorecard[] }

export interface MatchSummary {
  id: string;
  shareId: string;
  shareUrl: string | null;
  title: string;
  venue: string | null;
  status: MatchStatus;
  overs: number;
  teams: { A: { name: string }; B: { name: string } };
  innings: { no: number; teamName: string; runs: number; wickets: number; overs: string }[];
  result: MatchResult;
  createdAt: string;
  updatedAt: string;
}

export interface ListMeta { page: number; limit: number; total: number; totalPages: number }

export interface UserProfile { uid: string; email: string | null; name: string; photoURL: string | null }

export interface BallInput {
  runs: number;
  extra: Extra;
  boundary?: boolean;
  wicket?: { kind: WicketKind; playerOut?: string; fielder?: string } | null;
  clientId?: string;
}

export interface CreateMatchInput {
  title?: string;
  venue?: string | null;
  overs: number;
  playersPerTeam?: number;
  teamA?: { name?: string; players?: (string | null)[] };
  teamB?: { name?: string; players?: (string | null)[] };
  settings?: { maxOversPerBowler?: number | null; freeHitOnNoBall?: boolean };
}
