// The room's shared vocabulary: ids, constants, the town map and the state shapes. A leaf file: it
// imports data and nothing from the rules, the modules or the views, so everything else can import
// it without a cycle. room-state.ts re-exports it, so existing imports keep working.

import TOWN_MAP from './town-map.json';

export const GAMES = [
  'hot-takes', 'bad-answers', 'trivia', 'category-clash', 'estimate-it', 'stack-trace',
  'commit-roulette', 'who-said-it', 'two-truths', 'top-answers', 'on-the-scale', 'clue-grid',
  'sketchy', 'coding-race', 'who-broke-prod', 'the-toasties',
] as const;
export type GameId = (typeof GAMES)[number];

/** A building's vote circle in town, in world units (the same 2200 x 1500 plane the town draws). */
export interface VoteRing { game: GameId; building: string; x: number; y: number; rx: number; ry: number; labelDx: number; labelDy: number }

export const RINGS: readonly VoteRing[] = TOWN_MAP.rings as VoteRing[];
export const WORLD = { w: 2200, h: 1500 } as const;
export const BLOCKS: readonly (readonly [number, number, number, number])[] = TOWN_MAP.blocks as [number, number, number, number][];
export const AVATAR_BASES: readonly string[] = TOWN_MAP.bases;
export const AVATAR_HAT_BASES: readonly string[] = TOWN_MAP.hatBases;
export const AVATAR_HATS: readonly string[] = TOWN_MAP.hats;
export const DEFAULT_AVATAR = 'toast-butter';
export const TOWN_SECONDS = 45;
/** The farthest one walk message may carry a toast, so a refresh or a cheat cannot teleport. */
export const MAX_STEP = 140;
export const EMOTES = ['wave', 'hop', 'cheer', 'sit'] as const;
export type Emote = (typeof EMOTES)[number];

/** An avatar is a base, or a base and a hat as base.hat. Anything else falls back to the default toast. */
export function cleanAvatar(raw: string): string {
  const [base, hat, ...rest] = raw.split('.');
  if (!base || rest.length > 0 || !AVATAR_BASES.includes(base)) return DEFAULT_AVATAR;
  if (hat !== undefined && AVATAR_HAT_BASES.includes(base) && AVATAR_HATS.includes(hat)) return `${base}.${hat}`;
  return base;
}
export const MAX_NAME = 24;
export const MAX_TAKE = 160;
export const MAX_PLAYERS = 200;
export const CLASSIC_ROUNDS = 5;

export interface Player {
  id: string;
  name: string;
  avatar: string;
  x: number;
  y: number;
  joinedAt: number;
  score: number;
  online: boolean;
  /** True while this seat is watching the current game without taking part. */
  watching?: boolean;
  /** True when this seat first joined while no host screen was connected. A late seat cannot vote in or win a host election, so a stranger cannot walk into a host-less room and take it. */
  late?: boolean;
  /** The last emote this toast played, so every screen can show it once. */
  emote?: { kind: Emote; at: number };
  /** Where this toast stands in the side-view arena that runs under a game. See arena.ts. */
  arena?: ArenaBody;
}

export interface ArenaBody {
  x: number;
  y: number;
  /** 1 faces right, -1 faces left. */
  f: 1 | -1;
  stunUntil: number;
  punchAt: number;
  item: 'jam' | 'butter' | null;
  /** Punches that landed, for the little scoreboard under the game. */
  hits: number;
}

export interface Bump { playerId: string; at: number }

export type Phase = 'town' | 'lobby' | 'prompt' | 'answer' | 'reveal' | 'score';
export type HotTakesMode = 'classic' | 'split';
export type RoomTheme = 'oven' | 'valentines' | 'easter' | 'halloween' | 'christmas';
export const THEMES: readonly RoomTheme[] = ['oven', 'valentines', 'easter', 'halloween', 'christmas'];
export const THEME_LABELS: Record<RoomTheme, string> = {
  oven: 'The Oven', valentines: 'Valentines', easter: 'Easter', halloween: 'Halloween', christmas: 'Christmas',
};
/** The seasonal defaults by month, using the JavaScript Date month index (0 = January). */
export const SEASON_BY_MONTH: Partial<Record<number, RoomTheme>> = {
  1: 'valentines', 3: 'easter', 9: 'halloween', 11: 'christmas',
};
export function defaultThemeForDate(now: number): RoomTheme {
  return SEASON_BY_MONTH[new Date(now).getMonth()] ?? 'oven';
}
export type Vote = 'agree' | 'disagree';

export interface HotTakesTake { id: string; text: string; authorId: string | null }

export interface HotTakesResult {
  mode: HotTakesMode;
  take: HotTakesTake;
  agree: number;
  disagree: number;
  votes: number;
  /** The majority side, or null for a tie (including no votes). */
  majority: Vote | null;
  /** Points per voter id for this round. */
  voterPoints: Record<string, number>;
  authorId: string | null;
  authorPoints: number;
}

export interface HotTakesGame {
  /** Monotonic per-room game serial, so stale actions cannot match a later game's round. */
  serial: number;
  mode: HotTakesMode;
  round: number;
  totalRounds: number;
  pack?: string;
  take: HotTakesTake | null;
  /** The author of the current take; classic takes have no player author. */
  authorId: string | null;
  votes: Record<string, Vote>;
  /** What each player thinks most of the room will say. A right guess is what scores. */
  guesses?: Record<string, Vote>;
  result: HotTakesResult | null;
}

export interface TriviaGame {
  /** When answers opened and when each pick landed, for the speed bonus. */
  openedAt?: number;
  answeredAt?: Record<string, number>;
  serial: number;
  round: number;
  totalRounds: number;
  pack?: string;
  question: TriviaQuestion | null;
  /** Player id to the option index they picked; they may change it until the reveal. */
  answers: Record<string, number>;
  result: TriviaResult | null;
}

export interface TriviaResult {
  question: TriviaQuestion;
  /** Answers per option index, 0 to 3. */
  counts: number[];
  correctIds: string[];
  points: Record<string, number>;
}

export interface EstimateGame {
  serial: number;
  round: number;
  totalRounds: number;
  pack?: string;
  question: EstimateQuestion | null;
  /** Player id to their numeric guess; they may change it until the reveal. */
  guesses: Record<string, number>;
  result: EstimateResult | null;
}

export interface EstimateResult {
  question: EstimateQuestion;
  /** Player ids sorted closest first, then by id. */
  order: string[];
  points: Record<string, number>;
}

export interface CategoryClashClueState {
  id: string;
  category: string;
  value: number;
  text: string;
  answer: string;
  accept: readonly string[];
}

export interface CategoryClashAnswer {
  text: string;
  /** Server timestamp of the latest submitted answer, used for the fastest-correct tie-break. */
  at: number;
}

export interface CategoryClashResult {
  clue: CategoryClashClueState;
  /** Correct player ids in answer order. */
  correctIds: string[];
  fastestId: string | null;
  /** Final-round wager or standard clue points. */
  points: Record<string, number>;
  wagers: Record<string, number>;
  /** Every recorded answer, preserved for the reveal. */
  answers: Record<string, CategoryClashAnswer>;
  wagerRound: boolean;
}

export interface CategoryClashGame {
  /** Final-clue bets, taken before the clue shows. */
  bets?: Record<string, number>;
  /** The categories on this game's board and the clue ids it plays, in order. */
  board?: string[];
  order?: string[];
  serial: number;
  round: number;
  totalRounds: number;
  pack?: string;
  wagers: boolean;
  clue: CategoryClashClueState | null;
  answers: Record<string, CategoryClashAnswer>;
  result: CategoryClashResult | null;
}

export interface StackTraceGame {
  /** When answers opened and when each pick landed, for the speed bonus. */
  openedAt?: number;
  answeredAt?: Record<string, number>;
  serial: number;
  round: number;
  totalRounds: number;
  pack?: string;
  question: StackQuestion | null;
  answers: Record<string, number>;
  result: StackTraceResult | null;
}

export interface StackTraceResult {
  question: StackQuestion;
  counts: number[];
  correctIds: string[];
  points: Record<string, number>;
}

import type { TriviaQuestion } from './trivia.ts';
import type { EstimateQuestion } from './estimate.ts';
import type { StackQuestion } from './stack-trace.ts';
export type { TriviaQuestion, EstimateQuestion, StackQuestion };

/** One finished game in tonight's session, with the seat or seats that won it. */
export interface SessionGame {
  game: GameId;
  winners: string[];
}

export interface RoomState {
  /** Seeds every shuffle in the room (src/deck.ts). */
  deckSeed?: number;
  /** Per deck, the content ids this room has already seen. */
  usedContent?: Record<string, string[]>;
  code: string;
  theme: RoomTheme;
  hostId: string | null;
  hostKey: string | null;
  /** How many games this room has started. */
  gameCount: number;
  players: Record<string, Player>;
  seats?: Record<string, string>;
  phase: Phase;
  game: GameId | null;
  /** The active game's private state, owned by its module and keyed by game id. */
  gameStates?: Record<string, unknown>;
  /** The room kit folder the current game plays in. */
  roomId?: string;
  counter: number;
  lastBump: Bump | null;
  /** Legacy mirrors kept for stored rooms and older callers; written whenever gameStates changes. */
  hotTakes: HotTakesGame | null;
  trivia?: TriviaGame | null;
  estimate?: EstimateGame | null;
  townEndsAt: number | null;
  arenaSpots?: Record<string, number>;
  stations?: Record<string, number>;
  election?: Election | null;
  electionDueAt?: number | null;
  autoAdvance?: boolean;
  phaseEndsAt?: number | null;
  autoReveal?: boolean;
  /** Games completed in this session, for the between-games podium. */
  sessionGames?: SessionGame[];
  /** Scores at the start of the active game, used to find that game's winner. */
  sessionStartScores?: Record<string, number>;
  /** True while the host is showing the full-screen session podium. */
  podiumOpen?: boolean;
}

export interface Election {
  since: number;
  votes: Record<string, string>;
  endsAt: number;
}

export type HostActor = { hostKey: string };
