// The room's state and every rule that changes it. Pure: no I/O, no clock, no randomness of its
// own. The Durable Object in room.ts owns persistence and sockets and calls into this file, so
// every rule here is testable with plain bun test.

import { HOT_TAKES } from './hot-takes.ts';
import { TRIVIA_QUESTIONS, type TriviaQuestion } from './trivia.ts';
import { ESTIMATE_QUESTIONS, type EstimateQuestion } from './estimate.ts';
import TOWN_MAP from './town-map.json';

export const GAMES = [
  'hot-takes', 'bad-answers', 'trivia', 'category-clash', 'estimate-it', 'stack-trace',
  'commit-roulette', 'who-said-it', 'two-truths', 'top-answers', 'on-the-scale', 'clue-grid',
  'sketchy', 'coding-race', 'who-broke-prod', 'the-toasties',
] as const;
export type GameId = (typeof GAMES)[number];

/** A building's vote circle in town, in world units (the same 2200 x 1500 plane the town draws). */
export interface VoteRing { game: GameId; building: string; x: number; y: number; rx: number; ry: number }

// Each building is one game. The circles live in src/town-map.json so the scene draws the same ones.
export const RINGS: readonly VoteRing[] = TOWN_MAP.rings as VoteRing[]; // src/town-map.json, shared with the town scene

export const WORLD = { w: 2200, h: 1500 } as const;

/** Ground footprints a toast cannot walk through, shared with the town scene (src/town-map.json). */
export const BLOCKS: readonly (readonly [number, number, number, number])[] = TOWN_MAP.blocks as [number, number, number, number][];
export const AVATAR_BASES: readonly string[] = TOWN_MAP.bases;
export const AVATAR_HAT_BASES: readonly string[] = TOWN_MAP.hatBases;
export const AVATAR_HATS: readonly string[] = TOWN_MAP.hats;
export const DEFAULT_AVATAR = 'toast-butter';
/** Games a room can actually run today; the town only counts votes for these. */
export const PLAYABLE: readonly GameId[] = ['hot-takes', 'trivia', 'estimate-it'];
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
export type RoomTheme = 'oven' | 'christmas' | 'halloween';

const CHRISTMAS_TAKES = [
  'The best holiday meal is made entirely of side dishes.',
  'A team holiday party should end before dessert.',
  'Homemade gifts are better than anything on a wish list.',
  'The week between Christmas and New Year should have no meetings.',
  'Holiday decorations should stay up until the end of January.',
  'Secret Santa is better when nobody knows who brought what.',
  'The tree should be real, even if it sheds everywhere.',
  'New Year resolutions are worth making even when they fail.',
  'A white Christmas is better on a postcard than in the commute.',
  'Mulled everything is better than coffee in December.',
  'The best holiday song is the one you never hear in a shop.',
  'January should start on the second Monday.',
] as const;
const HALLOWEEN_TAKES = [
  'Homemade costumes are always better than store-bought costumes.',
  'The best haunted house is funny before it gets scary.',
  'Chocolate beats every other kind of Halloween candy.',
  'A pumpkin is better painted than carved.',
  'A costume party should have a theme everyone can ignore.',
  'The best Halloween decorations are the ones a neighbour hates.',
  'A good ghost story should end before the fire goes out.',
  'Matching group costumes work best when one person gave up.',
  'Candy corn is only bad when you eat it alone.',
  'The best part of a costume is the mask you can take off.',
  'Pumpkin spice is a season, not a personality.',
  'The scariest thing about Halloween is the inbox the next morning.',
] as const;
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
  take: HotTakesTake | null;
  /** The author of the current take; classic takes have no player author. */
  authorId: string | null;
  votes: Record<string, Vote>;
  result: HotTakesResult | null;
}

export interface TriviaGame {
  /** Monotonic per-room game serial, shared numbering with Hot Takes through gameCount. */
  serial: number;
  round: number;
  totalRounds: number;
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

export interface RoomState {
  code: string;
  theme: RoomTheme;
  hostId: string | null;
  /** The host screen's secret key, reserved when the room is created and kept in that browser. */
  hostKey: string | null;
  /** How many Hot Takes games this room has started; the next game gets this plus one. */
  gameCount: number;
  players: Record<string, Player>;
  /** Seat secrets by player id, kept server-side only. A player id is public, so the secret is what proves a seat is yours. */
  seats?: Record<string, string>;
  phase: Phase;
  game: GameId | null;
  counter: number;
  lastBump: Bump | null;
  hotTakes: HotTakesGame | null;
  trivia?: TriviaGame | null;
  estimate?: EstimateGame | null;
  /** When the town vote closes (epoch ms), or null while no vote is open. */
  townEndsAt: number | null;
  /** When each item spot in the arena has a new item ready, by spot id. */
  arenaSpots?: Record<string, number>;
  /** When each bakery station (the counter bell, the oven) was last worked, so every screen plays it once. */
  stations?: Record<string, number>;
  /** A vote for a new host, open while the host screen has been gone for a while. */
  election?: Election | null;
  /** When the host grace period ends and the next host vote should open, kept so a storage alarm can fire it. */
  electionDueAt?: number | null;
  /** Whether the room moves the current game phase on by itself when the timer runs out. On by default. */
  autoAdvance?: boolean;
  /** When the current game phase advances by itself (epoch ms), or null while no timer is running. */
  phaseEndsAt?: number | null;
  /** Whether an answer phase reveals as soon as every online eligible player has answered or voted. Off by default. */
  autoReveal?: boolean;
}

/** Who each player voted to make the next host, by voter id. */
export interface Election {
  since: number;
  votes: Record<string, string>;
  /** When this vote closes if nobody has a majority yet, so the dialog cannot cover a game forever. */
  endsAt: number;
}

/** Contracts fail loudly: a bad request is an error the caller shows, never a silent no-op. */
export class RoomError extends Error {
  constructor(
    readonly code:
      | 'name-empty' | 'name-taken' | 'room-full' | 'no-such-player' | 'not-in-town'
      | 'not-host' | 'seat-taken' | 'no-election' | 'wrong-phase' | 'no-game' | 'take-empty' | 'bad-vote' | 'author-cannot-vote' | 'stale',
    message: string,
  ) {
    super(message);
  }
}

export function createRoom(code: string, hostKey: string | null = null): RoomState {
  return {
    code, theme: 'oven', hostId: null, hostKey, gameCount: 0, players: {}, phase: 'town', game: null,
    counter: 0, lastBump: null, hotTakes: null, trivia: null, estimate: null, townEndsAt: null, electionDueAt: null,
    autoAdvance: true, phaseEndsAt: null, autoReveal: false,
  };
}

/** A room stored by an older build can lack fields added since; fill them before the rules run. */
export type StoredPlayer = Omit<Player, 'score' | 'online'> & Partial<Pick<Player, 'score' | 'online'>>;
type StoredHotTakes = Omit<HotTakesGame, 'serial'> & { serial?: number };

export type StoredRoom = Omit<RoomState, 'counter' | 'lastBump' | 'players' | 'phase' | 'hotTakes' | 'hostKey' | 'gameCount' | 'theme' | 'townEndsAt' | 'election'> & {
  townEndsAt?: number | null;
  theme?: RoomTheme;
  counter?: number;
  lastBump?: Bump | null;
  phase?: Phase | 'playing';
  hotTakes?: StoredHotTakes | null;
  hostKey?: string | null;
  gameCount?: number;
  election?: (Omit<Election, 'endsAt'> & { endsAt?: number }) | null;
  players: Record<string, StoredPlayer>;
};

export function hydrate(stored: StoredRoom): RoomState {
  const players: Record<string, Player> = Object.fromEntries(
    Object.entries(stored.players).map(([id, p]) => [id, { ...p, score: p.score ?? 0, online: p.online ?? true }]),
  );
  const phase: Phase = stored.phase === 'playing' ? 'lobby' : (stored.phase ?? 'town');
  const gameCount = stored.gameCount ?? 0;
  const hotTakes = stored.hotTakes
    ? { ...stored.hotTakes, serial: stored.hotTakes.serial ?? Math.max(gameCount, 1) }
    : null;
  const election = stored.election
    ? { ...stored.election, endsAt: stored.election.endsAt ?? stored.election.since + ELECTION_SECONDS * 1000 }
    : stored.election;
  return {
    ...stored,
    theme: stored.theme ?? 'oven',
    hostKey: stored.hostKey ?? null,
    gameCount: Math.max(gameCount, hotTakes?.serial ?? 0),
    players,
    phase,
    counter: stored.counter ?? 0,
    lastBump: stored.lastBump ?? null,
    hotTakes,
    trivia: stored.trivia ?? null,
    estimate: stored.estimate ?? null,
    townEndsAt: stored.townEndsAt ?? null,
    electionDueAt: stored.electionDueAt ?? null,
    election,
    autoAdvance: stored.autoAdvance ?? true,
    phaseEndsAt: stored.phaseEndsAt ?? null,
    autoReveal: stored.autoReveal ?? false,
  };
}

/** Own-property lookup only: ids like constructor or toString are never players. */
export function playerOf(state: RoomState, id: string): Player | undefined {
  return Object.hasOwn(state.players, id) ? state.players[id] : undefined;
}

/** Own-property lookup for keyed maps such as votes and round points. */
export function ownValue<T>(map: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}

/** The M0 spike counter: any joined player raises it by one per request. */
export function bump(state: RoomState, id: string, now: number): RoomState {
  if (!playerOf(state, id)) throw new RoomError('no-such-player', 'Join the room before bumping the counter.');
  return { ...state, counter: state.counter + 1, lastBump: { playerId: id, at: now } };
}

// No vowels and no look-alikes (I, L, O, 0, 1): a code nobody misreads on a shared screen.
const CODE_LETTERS = 'BCDFGHJKMNPQRSTVWXZ';
export function makeRoomCode(rand: () => number): string {
  let out = '';
  for (let i = 0; i < 4; i++) out += CODE_LETTERS[Math.floor(rand() * CODE_LETTERS.length)];
  return out;
}

const SPAWN = { x: 1100, y: 1060 }; // the path south of the fountain, clear of every vote circle

/** Where a toast appears: on the path, spread by seat so two toasts never stand on the same spot. */
function spawnPoint(id: string): { x: number; y: number } {
  const h = hashOf(id);
  return { x: SPAWN.x - 90 + (h % 180), y: SPAWN.y - 10 + ((h >>> 8) % 70) };
}

export function join(state: RoomState, p: { id: string; name: string; avatar: string; seat?: string }, now: number): RoomState {
  const name = p.name.trim().slice(0, MAX_NAME);
  if (!name) throw new RoomError('name-empty', 'Pick a name first.');
  const prev = playerOf(state, p.id);
  const held = state.seats?.[p.id];
  // An existing seat always needs its secret. A legacy seat with no stored secret is locked
  // until the host removes it, so a public player id can never take over a score or a vote.
  if (prev && (!p.seat || held !== p.seat)) throw new RoomError('seat-taken', 'That seat belongs to someone else.');
  const others = Object.values(state.players).filter((o) => o.id !== p.id);
  if (others.some((o) => o.name.toLowerCase() === name.toLowerCase())) {
    throw new RoomError('name-taken', `${name} is already here. Try another name.`);
  }
  if (!prev && others.length >= MAX_PLAYERS) throw new RoomError('room-full', 'This room is full.');
  const player: Player = prev
    ? { ...prev, name, avatar: cleanAvatar(p.avatar), online: true }
    : { id: p.id, name, avatar: cleanAvatar(p.avatar), ...spawnPoint(p.id), joinedAt: now, score: 0, online: true };
  const seats = p.seat && !held ? { ...state.seats, [p.id]: p.seat } : state.seats;
  return { ...state, hostId: state.hostId ?? p.id, players: { ...state.players, [p.id]: player }, ...(seats ? { seats } : {}) };
}

/** Explicit leave removes the seat and passes the host role to the longest-standing player. */
export function leave(state: RoomState, id: string): RoomState {
  if (!playerOf(state, id)) return state; // a second close for the same socket is normal, not an error
  const { [id]: _gone, ...players } = state.players;
  const { [id]: _seat, ...seats } = state.seats ?? {};
  const hostId = state.hostId === id
    ? (Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null)
    : state.hostId;
  return { ...state, players, seats, hostId };
}

/** A dropped socket keeps the seat, the score and the host role so a refresh gets right back in. */
export function disconnect(state: RoomState, id: string): RoomState {
  const p = playerOf(state, id);
  if (!p || !p.online) return state;
  return { ...state, players: { ...state.players, [id]: { ...p, online: false } } };
}

export function move(state: RoomState, id: string, x: number, y: number): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before walking around.');
  if (state.phase !== 'town') throw new RoomError('not-in-town', 'A game is running.');
  const cx = Math.min(Math.max(x, 0), WORLD.w), cy = Math.min(Math.max(y, 0), WORLD.h);
  return { ...state, players: { ...state.players, [id]: { ...p, x: cx, y: cy } } };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(Math.max(n, lo), hi);
}

export function blocked(x: number, y: number): boolean {
  return BLOCKS.some(([x1, y1, x2, y2]) => x > x1 && x < x2 && y > y1 && y < y2);
}

/** Walk toward a point: a step is capped, buildings and the pond stop a toast, and it slides along them. */
export function walk(state: RoomState, id: string, x: number, y: number): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before walking around.');
  if (state.phase !== 'town') throw new RoomError('not-in-town', 'A game is running.');
  let tx = clamp(x, 0, WORLD.w), ty = clamp(y, 0, WORLD.h);
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d > MAX_STEP) { tx = p.x + (dx * MAX_STEP) / d; ty = p.y + (dy * MAX_STEP) / d; }
  let nx = tx, ny = ty;
  if (!blocked(p.x, p.y) && blocked(tx, ty)) {
    if (!blocked(tx, p.y)) { nx = tx; ny = p.y; }
    else if (!blocked(p.x, ty)) { nx = p.x; ny = ty; }
    else { nx = p.x; ny = p.y; }
  }
  if (nx === p.x && ny === p.y) return state;
  return { ...state, players: { ...state.players, [id]: { ...p, x: nx, y: ny } } };
}

function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Put a toast inside a building's circle (the phone's jump button), spread so toasts do not stack. */
export function jumpTo(state: RoomState, id: string, game: GameId): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before walking around.');
  if (state.phase !== 'town') throw new RoomError('not-in-town', 'A game is running.');
  const ring = RINGS.find((r) => r.game === game);
  if (!ring) throw new RoomError('no-game', 'There is no building for that game.');
  const h = hashOf(id), a = (h % 360) * (Math.PI / 180), k = 0.15 + ((h >>> 9) % 55) / 100;
  const x = ring.x + Math.cos(a) * ring.rx * k, y = ring.y + Math.sin(a) * ring.ry * k;
  return { ...state, players: { ...state.players, [id]: { ...p, x, y } } };
}

/** A toast plays an emote. Repeats inside a second are ignored so a held button does not flood the room. */
export function emote(state: RoomState, id: string, kind: Emote, now: number): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before waving.');
  // Emotes work in town and in the bakery room alike: waiting for the others is when people use them.
  if (!EMOTES.includes(kind)) throw new RoomError('stale', 'That is not an emote.');
  if (p.emote && now - p.emote.at < 900) return state;
  return { ...state, players: { ...state.players, [id]: { ...p, emote: { kind, at: now } } } };
}

export function inRing(r: VoteRing, x: number, y: number): boolean {
  const dx = (x - r.x) / r.rx, dy = (y - r.y) / r.ry;
  return dx * dx + dy * dy <= 1;
}

/** Who stands in which circle. A player in no circle has not voted. */
export function tally(state: RoomState, only?: readonly GameId[]): Map<GameId, string[]> {
  const out = new Map<GameId, string[]>();
  for (const p of Object.values(state.players)) {
    if (!p.online) continue;
    const ring = RINGS.find((r) => inRing(r, p.x, p.y) && (!only || only.includes(r.game)));
    if (ring) out.set(ring.game, [...(out.get(ring.game) ?? []), p.id]);
  }
  return out;
}

/** The leading game: most players, ties broken by catalog order so the result never flickers. */
export function leader(state: RoomState, only?: readonly GameId[]): { game: GameId; count: number; total: number } | null {
  const t = tally(state, only);
  let best: { game: GameId; count: number } | null = null;
  for (const game of GAMES) {
    const count = t.get(game)?.length ?? 0;
    if (count > 0 && (!best || count > best.count)) best = { game, count };
  }
  return best && { ...best, total: Object.values(state.players).filter((p) => p.online).length };
}

/** When the town timer ends: the leader wins, or the host's pick when nobody voted. */
export function startNextGame(state: RoomState, hostPick: GameId): RoomState {
  const lead = leader(state);
  return { ...state, phase: 'lobby', game: lead?.game ?? hostPick };
}

/** The host opens the town vote: the circles count until the clock runs out. */
export function openTown(state: RoomState, actor: HostActor, now: number, seconds = TOWN_SECONDS): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'A game is already running.');
  if (state.townEndsAt !== null) throw new RoomError('wrong-phase', 'The vote is already open.');
  if (!Object.values(state.players).some((p) => p.online)) throw new RoomError('no-such-player', 'Someone has to join before a vote can open.');
  if (!Number.isFinite(seconds) || seconds < 5 || seconds > 300) throw new RoomError('wrong-phase', 'A vote runs between 5 and 300 seconds.');
  return { ...state, townEndsAt: now + seconds * 1000 };
}

/** The leading playable game starts, or Hot Takes when nobody stood in a circle. */
function finishTown(state: RoomState): RoomState {
  const game = leader(state, PLAYABLE)?.game ?? 'hot-takes';
  const closed = { ...state, townEndsAt: null, phase: 'town' as const, game: null };
  const start = (): RoomState => {
    if (game === 'hot-takes') return launchHotTakes(closed, 'classic', {});
    if (game === 'trivia') return launchTrivia(closed, {});
    if (game === 'estimate-it') return launchEstimate(closed, {});
    return startNextGame(closed, game);
  };
  try {
    return start();
  } catch (error) {
    if (!(error instanceof RoomError)) throw error;
    // The winning game cannot seat the room (for example a solo Trivia vote): fall back to
    // Hot Takes if anyone is here, or simply close the vote back to town so the alarm stops.
    try {
      return launchHotTakes(closed, 'classic', {});
    } catch {
      return closed;
    }
  }
}

/** The clock ran out. Called by the room's alarm, never by a player. */
export function closeTown(state: RoomState, now: number): RoomState {
  if (state.phase !== 'town' || state.townEndsAt === null) throw new RoomError('stale', 'No town vote is open.');
  if (now < state.townEndsAt) throw new RoomError('stale', 'The vote is still open.');
  return finishTown(state);
}

/** The host ends the vote early. */
export function skipTown(state: RoomState, actor: HostActor): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town' || state.townEndsAt === null) throw new RoomError('wrong-phase', 'No town vote is open.');
  return finishTown(state);
}

const VALID_HOST_KEY = /^[A-Za-z0-9_-]{16,64}$/;

/** The host screen claims the room's key once; a second browser with the code cannot take over. */
export function claimHost(state: RoomState, key: string): RoomState {
  if (!VALID_HOST_KEY.test(key)) throw new RoomError('not-host', 'That host key is not valid.');
  if (state.hostKey === null || state.hostKey !== key) {
    throw new RoomError('not-host', 'This host screen does not control this room.');
  }
  return state;
}

/** How long the host screen may be gone before the players are asked who hosts next. */
export const HOST_GRACE_MS = 20_000;

/** How long a phase may sit before the room moves it on when auto-advance is on. */
export const PHASE_SECONDS = { prompt: 60, answer: 90, reveal: 30, score: 60 } as const;

function timedPhase(state: RoomState): boolean {
  if (state.autoAdvance === false) return false;
  if (state.phase === 'town' || state.phase === 'lobby') return false;
  // Split Decision's prompt waits for the author, so it is not put on a timer.
  if (state.phase === 'prompt' && state.game === 'hot-takes' && state.hotTakes?.mode === 'split') return false;
  return state.phase === 'prompt' || state.phase === 'answer' || state.phase === 'reveal' || state.phase === 'score';
}

/** Stamp a phase timer on a game state that has just entered a new phase, or clear it. */
function withDeadline(state: RoomState, now?: number): RoomState {
  if (now === undefined || !timedPhase(state)) return state.phaseEndsAt == null ? state : { ...state, phaseEndsAt: null };
  const seconds = PHASE_SECONDS[state.phase as keyof typeof PHASE_SECONDS];
  return { ...state, phaseEndsAt: now + seconds * 1000 };
}

/** Give an older stored room a fresh phase deadline when it was saved in a timed phase. */
export function resumeTimers(state: RoomState, now: number): RoomState {
  if (state.phaseEndsAt != null || !timedPhase(state)) return state;
  return withDeadline(state, now);
}

/** Turn the phase timer on or off. Turning it on starts a fresh timer for the current phase. */
export function setAutoAdvance(state: RoomState, actor: HostActor, on: boolean, now?: number): RoomState {
  requireHost(state, actor);
  const next = { ...state, autoAdvance: on };
  if (!on) return { ...next, phaseEndsAt: null };
  return withDeadline(next, now);
}

/** Whether every online player who may answer the current phase has answered it. */
export function allAnswered(state: RoomState): boolean {
  if (state.phase !== 'answer') return false;
  const online = Object.values(state.players).filter((p) => p.online);
  if (online.length === 0) return false;
  if (state.game === 'hot-takes' && state.hotTakes) {
    const game = state.hotTakes;
    const eligible = game.mode === 'split' ? online.filter((p) => p.id !== game.authorId) : online;
    return eligible.length > 0 && eligible.every((p) => ownValue(game.votes, p.id) !== undefined);
  }
  if (state.game === 'trivia' && state.trivia) {
    const game = state.trivia;
    return online.every((p) => ownValue(game.answers, p.id) !== undefined);
  }
  if (state.game === 'estimate-it' && state.estimate) {
    const game = state.estimate;
    return online.every((p) => ownValue(game.guesses, p.id) !== undefined);
  }
  return false;
}

/** Turn auto-reveal on or off: when on, the reveal happens as soon as everyone eligible has voted. */
export function setAutoReveal(state: RoomState, actor: HostActor, on: boolean): RoomState {
  requireHost(state, actor);
  return { ...state, autoReveal: on };
}

/** The last eligible vote arrived and the host turned auto-reveal on: move to the reveal. */
export function autoReveal(state: RoomState, now?: number): RoomState {
  if (state.autoReveal !== true || state.phase !== 'answer' || !allAnswered(state)) return state;
  try {
    if (state.game === 'hot-takes') return stepHotTakes(state, now);
    if (state.game === 'trivia') return stepTrivia(state, now);
    if (state.game === 'estimate-it') return stepEstimate(state, now);
  } catch {
    return state;
  }
  return state;
}

/** The phase clock ran out: move the game on as the host's button would. Pure and clockless. */
export function autoAdvance(state: RoomState, now: number): RoomState {
  if (state.autoAdvance === false || state.phaseEndsAt == null || now < state.phaseEndsAt) return state;
  if (state.phase === 'town' || state.phase === 'lobby') return { ...state, phaseEndsAt: null };
  try {
    if (state.game === 'hot-takes') return stepHotTakes(state, now);
    if (state.game === 'trivia') return stepTrivia(state, now);
    if (state.game === 'estimate-it') return stepEstimate(state, now);
  } catch {
    // A split author dropped or the phase is no longer valid: clear the timer rather than loop.
    return { ...state, phaseEndsAt: null };
  }
  return { ...state, phaseEndsAt: null };
}

/** How long an open host vote waits for a majority before it closes and tries again later. */
export const ELECTION_SECONDS = 45;

/** Start a host vote, if anyone is here to hold it. Opening twice keeps the first vote. */
export function openElection(state: RoomState, now: number): RoomState {
  if (state.election) return state;
  if (!Object.values(state.players).some((p) => p.online)) return state;
  return { ...state, election: { since: now, votes: {}, endsAt: now + ELECTION_SECONDS * 1000 }, electionDueAt: null };
}

/** Remember when the host grace window ends, so a durable alarm can open the vote after an eviction. Keep the earliest deadline. */
export function scheduleElection(state: RoomState, at: number): RoomState {
  if (state.election) return state;
  if (state.electionDueAt != null && state.electionDueAt <= at) return state;
  return { ...state, electionDueAt: at };
}

/** End the vote, because the host came back or someone won it. */
export function closeElection(state: RoomState): RoomState {
  return state.election || state.electionDueAt ? { ...state, election: null, electionDueAt: null } : state;
}

/** One vote each, and it can be changed. Only players who are here can vote or be voted for. */
export function voteHost(state: RoomState, voterId: string, candidateId: string): RoomState {
  if (!state.election) throw new RoomError('no-election', 'No host vote is open.');
  const voter = playerOf(state, voterId);
  if (!voter?.online) throw new RoomError('no-such-player', 'Join the room first.');
  const candidate = playerOf(state, candidateId);
  if (!candidate?.online) throw new RoomError('bad-vote', 'That player is not here.');
  return { ...state, election: { ...state.election, votes: { ...state.election.votes, [voterId]: candidateId } } };
}

/** Votes per candidate, counting only voters and candidates who are still here. */
export function electionTally(state: RoomState): { counts: Record<string, number>; online: number } {
  const online = Object.values(state.players).filter((p) => p.online).length;
  const counts: Record<string, number> = {};
  for (const [voter, cand] of Object.entries(state.election?.votes ?? {})) {
    if (playerOf(state, voter)?.online && playerOf(state, cand)?.online) counts[cand] = (counts[cand] ?? 0) + 1;
  }
  return { counts, online };
}

/** The candidate with more than half of the players here behind them, or null. */
export function electionWinner(state: RoomState): string | null {
  const { counts, online } = electionTally(state);
  for (const [id, n] of Object.entries(counts)) if (n * 2 > online) return id;
  return null;
}

/** The winner becomes host under a fresh key, so the old host screen no longer controls the room. */
export function handOver(state: RoomState, winnerId: string, newKey: string): RoomState {
  if (!VALID_HOST_KEY.test(newKey)) throw new RoomError('not-host', 'That host key is not valid.');
  if (!playerOf(state, winnerId)) throw new RoomError('no-such-player', 'That player is not in the room.');
  return { ...state, hostKey: newKey, hostId: winnerId, election: null, electionDueAt: null };
}

/** Remove a disconnected seat so its name and slot are free again. Allowed between games only. */
export function kick(state: RoomState, actor: HostActor, id: string): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town' && state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'Remove a disconnected player in town or in the lobby.');
  }
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'That player is not in the room.');
  if (p.online) throw new RoomError('wrong-phase', 'That player is still connected.');
  const { [id]: _gone, ...players } = state.players;
  const { [id]: _seat, ...seats } = state.seats ?? {};
  const hostId = state.hostId === id
    ? (Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null)
    : state.hostId;
  const election = state.election
    ? {
        ...state.election,
        votes: Object.fromEntries(Object.entries(state.election.votes).filter(([voter, candidate]) => voter !== id && candidate !== id)),
      }
    : state.election;
  return { ...state, players, seats, hostId, ...(election !== undefined ? { election } : {}) };
}

/** The host screen holding the room key. A player's host label never grants host controls. */
export type HostActor = { hostKey: string };

export function isHost(state: RoomState, actor: HostActor): boolean {
  return VALID_HOST_KEY.test(actor.hostKey) && state.hostKey === actor.hostKey;
}

function requireHost(state: RoomState, actor: HostActor) {
  if (!isHost(state, actor)) throw new RoomError('not-host', 'Only the host can do that.');
}

function playerOrder(state: RoomState): string[] {
  return Object.values(state.players)
    .sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))
    .map((p) => p.id);
}

function nextOnlineFrom(state: RoomState, order: string[], start: number): string | null {
  for (let offset = 0; offset < order.length; offset++) {
    const id = order[(start + offset) % order.length]!;
    if (playerOf(state, id)?.online) return id;
  }
  return null;
}

/** Pick the round's roster slot, stepping forward past offline writers to the next online one. */
function authorForRound(state: RoomState, round: number): string | null {
  const order = playerOrder(state);
  if (order.length === 0) return null;
  return nextOnlineFrom(state, order, (round - 1) % order.length);
}

function classicTake(round: number, theme: RoomTheme): HotTakesTake {
  const takes = theme === 'christmas' ? CHRISTMAS_TAKES : theme === 'halloween' ? HALLOWEEN_TAKES : HOT_TAKES;
  return { id: `classic-${round}`, text: takes[(round - 1) % takes.length]!, authorId: null };
}

export function setRoomTheme(state: RoomState, actor: HostActor, theme: RoomTheme): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'Change the theme between games.');
  return { ...state, theme };
}

/** Host starts a Hot Takes game. Classic deals bundled takes; Split Decision authors rotate. */
export function startHotTakes(
  state: RoomState,
  actor: HostActor,
  mode: HotTakesMode,
  options: { rounds?: number; gameCount?: number } = {},
): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'A game is already running.');
  if (options.gameCount !== undefined && options.gameCount !== state.gameCount) {
    throw new RoomError('stale', 'That start was for an earlier game.');
  }
  return launchHotTakes(state, mode, options);
}

/** The rounds a host may choose on the board, the same range the catalog declares for Hot Takes. */
export const ROUND_RANGE = { min: 3, max: 12 } as const;

/**
 * The host sets the game on the chalkboard while everyone waits in the lobby: the mode and the number
 * of rounds. The game keeps its serial, so a stale tap from an earlier game is still refused.
 */
export function configureHotTakes(
  state: RoomState,
  actor: HostActor,
  options: { mode?: HotTakesMode; rounds?: number },
): RoomState {
  requireHost(state, actor);
  const game = state.hotTakes;
  if (state.game !== 'hot-takes' || !game || state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'The game can only be set up in its lobby.');
  }
  const mode = options.mode ?? game.mode;
  const order = playerOrder(state);
  const online = Object.values(state.players).filter((p) => p.online);
  if (mode === 'split' && online.length < 2) {
    throw new RoomError('wrong-phase', 'Split Decision needs at least two players so someone can vote.');
  }
  const rounds = options.rounds ?? (options.mode && options.mode !== game.mode && mode === 'split' ? Math.min(order.length * 2, ROUND_RANGE.max) : game.totalRounds);
  if (!Number.isInteger(rounds) || rounds < ROUND_RANGE.min || rounds > ROUND_RANGE.max) {
    throw new RoomError('wrong-phase', `Pick between ${ROUND_RANGE.min} and ${ROUND_RANGE.max} rounds.`);
  }
  return {
    ...state,
    phaseEndsAt: null,
    hotTakes: { ...game, mode, totalRounds: rounds, round: 1, authorId: mode === 'split' ? authorForRound(state, 1) : null },
  };
}

function launchHotTakes(
  state: RoomState,
  mode: HotTakesMode,
  options: { rounds?: number; gameCount?: number },
): RoomState {
  const order = playerOrder(state);
  const online = Object.values(state.players).filter((p) => p.online);
  if (online.length === 0) throw new RoomError('no-such-player', 'Someone has to join before a game can start.');
  if (mode === 'split' && online.length < 2) {
    throw new RoomError('wrong-phase', 'Split Decision needs at least two players so someone can vote.');
  }
  const totalRounds = options.rounds ?? (mode === 'split' ? Math.min(order.length * 2, 12) : CLASSIC_ROUNDS);
  if (!Number.isInteger(totalRounds) || totalRounds < 1) throw new RoomError('wrong-phase', 'Rounds must be a positive number.');
  const serial = state.gameCount + 1;
  return {
    ...state,
    gameCount: serial,
    townEndsAt: null,
    phase: 'lobby',
    game: 'hot-takes',
    trivia: null,
    estimate: null,
    phaseEndsAt: null,
    hotTakes: {
      serial, mode, round: 1, totalRounds, take: null,
      authorId: mode === 'split' ? authorForRound(state, 1) : null,
      votes: {}, result: null,
    },
  };
}

function beginRound(state: RoomState, game: HotTakesGame, now?: number): RoomState {
  if (game.mode === 'classic') {
    return withDeadline({
      ...state,
      phase: 'prompt',
      hotTakes: { ...game, take: classicTake(game.round, state.theme), authorId: null, votes: {}, result: null },
    }, now);
  }
  const authorId = authorForRound(state, game.round);
  return withDeadline({
    ...state,
    phase: 'prompt',
    hotTakes: { ...game, take: null, authorId, votes: {}, result: null },
  }, now);
}

/** Vote tallies and round points. Voters read the room (+100 majority, +150 minority, ties +100); Split authors score for closeness. */
export function scoreHotTakes(
  mode: HotTakesMode,
  take: HotTakesTake,
  votes: Record<string, Vote>,
  players: Record<string, Player>,
): HotTakesResult {
  const entries = Object.entries(votes).filter(([id]) => Object.hasOwn(players, id) && (mode !== 'split' || id !== take.authorId));
  const agree = entries.filter(([, v]) => v === 'agree').length;
  const disagree = entries.length - agree;
  const total = entries.length;
  const majority: Vote | null = total === 0 || agree === disagree ? null : agree > disagree ? 'agree' : 'disagree';
  const voterPoints: Record<string, number> = Object.fromEntries(
    entries.map(([id, vote]) => [id, majority === null ? 100 : vote === majority ? 100 : 150]),
  );
  const authorId = mode === 'split' ? take.authorId : null;
  const authorPoints = authorId && total > 0
    ? 300 * (1 - Math.abs(agree - disagree) / total)
    : 0;
  return { mode, take, agree, disagree, votes: total, majority, voterPoints, authorId, authorPoints };
}

function applyRoundPoints(state: RoomState, result: HotTakesResult): RoomState {
  const players: Record<string, Player> = Object.fromEntries(
    Object.entries(state.players).map(([id, p]) => {
      const points = (ownValue(result.voterPoints, id) ?? 0) + (id === result.authorId ? result.authorPoints : 0);
      return [id, points === 0 ? p : { ...p, score: p.score + points }];
    }),
  );
  return { ...state, players };
}

/** Back in town everyone stands on the plaza path again, spread out so toasts do not stack. */
function respawn(players: Record<string, Player>): Record<string, Player> {
  return Object.fromEntries(Object.entries(players).map(([id, p]) => {
    return [id, { ...p, ...spawnPoint(id), emote: undefined, arena: undefined }];
  }));
}

/** The host moves the game to its next phase. In Split Decision's prompt, the author's submit does it. */
export function advanceHotTakes(
  state: RoomState,
  actor: HostActor,
  expect?: { phase: Phase; round: number; serial?: number },
  now?: number,
): RoomState {
  requireHost(state, actor);
  const game = state.hotTakes;
  if (state.game !== 'hot-takes' || !game) throw new RoomError('no-game', 'No Hot Takes game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  return stepHotTakes(state, now);
}

function stepHotTakes(state: RoomState, now?: number): RoomState {
  const game = state.hotTakes!;
  switch (state.phase) {
    case 'lobby':
      return beginRound(state, game, now);
    case 'prompt':
      if (game.mode === 'split') {
        const author = game.authorId ? playerOf(state, game.authorId) : undefined;
        if (author?.online) throw new RoomError('wrong-phase', 'Waiting for the author to write a take.');
        // The author dropped before writing: give the round to the next online player.
        const order = playerOrder(state);
        const at = game.authorId ? order.indexOf(game.authorId) : -1;
        const authorId = order.length > 0
          ? nextOnlineFrom(state, order, at >= 0 ? (at + 1) % order.length : 0)
          : null;
        if (!authorId) throw new RoomError('wrong-phase', 'Nobody is online to write the take.');
        return withDeadline({
          ...state,
          phase: 'prompt',
          hotTakes: { ...game, take: null, authorId, votes: {}, result: null },
        }, now);
      }
      return withDeadline({ ...state, phase: 'answer', hotTakes: { ...game, votes: {}, result: null } }, now);
    case 'answer': {
      const take = game.take;
      if (!take) throw new RoomError('wrong-phase', 'There is no take to reveal.');
      const result = scoreHotTakes(game.mode, take, game.votes, state.players);
      const scored = applyRoundPoints(state, result);
      return withDeadline({ ...scored, phase: 'reveal', hotTakes: { ...game, result } }, now);
    }
    case 'reveal':
      return withDeadline({ ...state, phase: 'score' }, now);
    case 'score': {
      if (game.round < game.totalRounds) {
        return beginRound(state, { ...game, round: game.round + 1, take: null, authorId: null, votes: {}, result: null }, now);
      }
      return withDeadline({ ...state, phase: 'town', game: null, hotTakes: null, townEndsAt: null, players: respawn(state.players) }, now);
    }
    default:
      throw new RoomError('no-game', 'No Hot Takes game is running.');
  }
}

/** Split Decision's author writes the round's take; that opens voting. */
export function submitTake(
  state: RoomState,
  id: string,
  text: string,
  expect?: { round: number; serial?: number },
  now?: number,
): RoomState {
  const game = state.hotTakes;
  if (state.game !== 'hot-takes' || !game) throw new RoomError('no-game', 'No Hot Takes game is running.');
  if (expect && (expect.round !== game.round || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That take was for an earlier round.');
  }
  if (game.mode !== 'split') throw new RoomError('wrong-phase', 'Classic Hot Takes uses bundled takes.');
  if (state.phase !== 'prompt') throw new RoomError('wrong-phase', 'The take is already in.');
  if (!playerOf(state, id)) throw new RoomError('no-such-player', 'Join the room before writing a take.');
  if (id !== game.authorId) throw new RoomError('wrong-phase', 'Only this round\'s author can write the take.');
  const clean = text.trim().slice(0, MAX_TAKE);
  if (!clean) throw new RoomError('take-empty', 'Write a take first.');
  return withDeadline({
    ...state,
    phase: 'answer',
    hotTakes: {
      ...game,
      take: { id: `split-${game.round}-${id}`, text: clean, authorId: id },
      votes: {},
      result: null,
    },
  }, now);
}

/** A joined player votes agree or disagree, and may change it until the host closes voting. */
export function voteHotTakes(
  state: RoomState,
  id: string,
  choice: Vote,
  expect?: { round: number; serial?: number },
): RoomState {
  const game = state.hotTakes;
  if (state.game !== 'hot-takes' || !game) throw new RoomError('no-game', 'No Hot Takes game is running.');
  if (expect && (expect.round !== game.round || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That vote was for an earlier take.');
  }
  if (state.phase !== 'answer') throw new RoomError('wrong-phase', 'Voting is not open right now.');
  if (!playerOf(state, id)) throw new RoomError('no-such-player', 'Join the room before voting.');
  if (choice !== 'agree' && choice !== 'disagree') throw new RoomError('bad-vote', 'Vote agree or disagree.');
  if (game.mode === 'split' && game.authorId === id) {
    throw new RoomError('author-cannot-vote', 'You wrote this take, so you sit this vote out.');
  }
  return { ...state, hotTakes: { ...game, votes: { ...game.votes, [id]: choice } } };
}

/** Trivia round bounds: the deck holds more than the maximum, so one game never repeats a question. */
export const TRIVIA_ROUND_RANGE = { min: 3, max: Math.min(12, TRIVIA_QUESTIONS.length) } as const;
export const TRIVIA_DEFAULT_ROUNDS = Math.min(10, TRIVIA_ROUND_RANGE.max);

function triviaQuestion(serial: number, round: number): TriviaQuestion {
  const n = TRIVIA_QUESTIONS.length;
  // Successive games start three questions further in, and a game never wraps onto a repeat.
  return TRIVIA_QUESTIONS[((serial - 1) * 3 + (round - 1)) % n]!;
}

function launchTrivia(state: RoomState, options: { rounds?: number; gameCount?: number }): RoomState {
  const online = Object.values(state.players).filter((p) => p.online);
  if (online.length < 2) throw new RoomError('no-such-player', 'Trivia needs at least two players.');
  const totalRounds = options.rounds ?? TRIVIA_DEFAULT_ROUNDS;
  if (!Number.isInteger(totalRounds) || totalRounds < TRIVIA_ROUND_RANGE.min || totalRounds > TRIVIA_ROUND_RANGE.max) {
    throw new RoomError('wrong-phase', `Pick between ${TRIVIA_ROUND_RANGE.min} and ${TRIVIA_ROUND_RANGE.max} questions.`);
  }
  const serial = state.gameCount + 1;
  return {
    ...state,
    gameCount: serial,
    townEndsAt: null,
    phase: 'lobby',
    game: 'trivia',
    hotTakes: null,
    estimate: null,
    phaseEndsAt: null,
    trivia: { serial, round: 1, totalRounds, question: null, answers: {}, result: null },
  };
}

/** Host starts Trivia from town. The deck is bundled; host options are the number of questions. */
export function startTrivia(
  state: RoomState,
  actor: HostActor,
  options: { rounds?: number; gameCount?: number } = {},
): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'A game is already running.');
  if (options.gameCount !== undefined && options.gameCount !== state.gameCount) {
    throw new RoomError('stale', 'That start was for an earlier game.');
  }
  return launchTrivia(state, options);
}

/** The host sets the number of Trivia questions while everyone waits in the lobby. */
export function configureTrivia(state: RoomState, actor: HostActor, options: { rounds?: number }): RoomState {
  requireHost(state, actor);
  const game = state.trivia;
  if (state.game !== 'trivia' || !game || state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'Trivia can only be set up in its lobby.');
  }
  const rounds = options.rounds ?? game.totalRounds;
  if (!Number.isInteger(rounds) || rounds < TRIVIA_ROUND_RANGE.min || rounds > TRIVIA_ROUND_RANGE.max) {
    throw new RoomError('wrong-phase', `Pick between ${TRIVIA_ROUND_RANGE.min} and ${TRIVIA_ROUND_RANGE.max} questions.`);
  }
  return { ...state, phaseEndsAt: null, trivia: { ...game, totalRounds: rounds, round: 1, question: null, answers: {}, result: null } };
}

function beginTriviaRound(state: RoomState, game: TriviaGame, now?: number): RoomState {
  return withDeadline({
    ...state,
    phase: 'prompt',
    trivia: {
      ...game,
      question: triviaQuestion(game.serial, game.round),
      answers: {},
      result: null,
    },
  }, now);
}

/** Score every recorded answer for the current question. Correct answers pay 100 points. */
export function scoreTrivia(
  question: TriviaQuestion,
  answers: Record<string, number>,
  players: Record<string, Player>,
): TriviaResult {
  const counts = [0, 0, 0, 0];
  const correctIds: string[] = [];
  const points: Record<string, number> = {};
  for (const [id, choice] of Object.entries(answers)) {
    if (!Object.hasOwn(players, id) || !Number.isInteger(choice) || choice < 0 || choice > 3) continue;
    counts[choice] = counts[choice]! + 1;
    if (choice === question.answer) {
      correctIds.push(id);
      points[id] = 100;
    }
  }
  return { question, counts, correctIds, points };
}

export function advanceTrivia(
  state: RoomState,
  actor: HostActor,
  expect?: { phase: Phase; round: number; serial?: number },
  now?: number,
): RoomState {
  requireHost(state, actor);
  const game = state.trivia;
  if (state.game !== 'trivia' || !game) throw new RoomError('no-game', 'No Trivia game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  return stepTrivia(state, now);
}

function stepTrivia(state: RoomState, now?: number): RoomState {
  const game = state.trivia!;
  switch (state.phase) {
    case 'lobby':
      return beginTriviaRound(state, game, now);
    case 'prompt':
      return withDeadline({ ...state, phase: 'answer' }, now);
    case 'answer': {
      const question = game.question;
      if (!question) throw new RoomError('wrong-phase', 'There is no question to score.');
      const result = scoreTrivia(question, game.answers, state.players);
      const players: Record<string, Player> = Object.fromEntries(
        Object.entries(state.players).map(([id, p]) => {
          const pts = ownValue(result.points, id) ?? 0;
          return [id, pts === 0 ? p : { ...p, score: p.score + pts }];
        }),
      );
      return withDeadline({ ...state, players, phase: 'reveal', trivia: { ...game, result } }, now);
    }
    case 'reveal':
      return withDeadline({ ...state, phase: 'score' }, now);
    case 'score': {
      if (game.round < game.totalRounds) {
        return beginTriviaRound(state, { ...game, round: game.round + 1, question: null, answers: {}, result: null }, now);
      }
      return withDeadline({
        ...state, phase: 'town', game: null, hotTakes: null, trivia: null, estimate: null, townEndsAt: null,
        players: respawn(state.players),
      }, now);
    }
    default:
      throw new RoomError('no-game', 'No Trivia game is running.');
  }
}

/** A phone picks one of four answers, and may change it until the host reveals. */
export function answerTrivia(
  state: RoomState,
  id: string,
  choice: number,
  expect?: { round: number; serial?: number },
): RoomState {
  const game = state.trivia;
  if (state.game !== 'trivia' || !game) throw new RoomError('no-game', 'No Trivia game is running.');
  if (expect && (expect.round !== game.round || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That answer was for an earlier question.');
  }
  if (state.phase !== 'answer') throw new RoomError('wrong-phase', 'Answers are not open right now.');
  if (!playerOf(state, id)) throw new RoomError('no-such-player', 'Join the room before answering.');
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) throw new RoomError('bad-vote', 'Pick one of the four answers.');
  return { ...state, trivia: { ...game, answers: { ...game.answers, [id]: choice } } };
}

/** Estimate It round bounds: the bundled deck has twelve questions and no game repeats one. */
export const ESTIMATE_ROUND_RANGE = { min: 3, max: Math.min(12, ESTIMATE_QUESTIONS.length) } as const;
export const ESTIMATE_DEFAULT_ROUNDS = Math.min(6, ESTIMATE_ROUND_RANGE.max);

function estimateQuestion(serial: number, round: number): EstimateQuestion {
  const n = ESTIMATE_QUESTIONS.length;
  return ESTIMATE_QUESTIONS[((serial - 1) * 2 + (round - 1)) % n]!;
}

function launchEstimate(state: RoomState, options: { rounds?: number; gameCount?: number }): RoomState {
  const online = Object.values(state.players).filter((p) => p.online);
  if (online.length < 2) throw new RoomError('no-such-player', 'Estimate It needs at least two players.');
  const totalRounds = options.rounds ?? ESTIMATE_DEFAULT_ROUNDS;
  if (!Number.isInteger(totalRounds) || totalRounds < ESTIMATE_ROUND_RANGE.min || totalRounds > ESTIMATE_ROUND_RANGE.max) {
    throw new RoomError('wrong-phase', `Pick between ${ESTIMATE_ROUND_RANGE.min} and ${ESTIMATE_ROUND_RANGE.max} questions.`);
  }
  const serial = state.gameCount + 1;
  return {
    ...state,
    gameCount: serial,
    townEndsAt: null,
    phase: 'lobby',
    game: 'estimate-it',
    hotTakes: null,
    trivia: null,
    estimate: { serial, round: 1, totalRounds, question: null, guesses: {}, result: null },
    phaseEndsAt: null,
  };
}

/** Host starts Estimate It from town. */
export function startEstimate(
  state: RoomState,
  actor: HostActor,
  options: { rounds?: number; gameCount?: number } = {},
): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'A game is already running.');
  if (options.gameCount !== undefined && options.gameCount !== state.gameCount) {
    throw new RoomError('stale', 'That start was for an earlier game.');
  }
  return launchEstimate(state, options);
}

/** Host sets the number of Estimate It questions in its lobby. */
export function configureEstimate(state: RoomState, actor: HostActor, options: { rounds?: number }): RoomState {
  requireHost(state, actor);
  const game = state.estimate;
  if (state.game !== 'estimate-it' || !game || state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'Estimate It can only be set up in its lobby.');
  }
  const rounds = options.rounds ?? game.totalRounds;
  if (!Number.isInteger(rounds) || rounds < ESTIMATE_ROUND_RANGE.min || rounds > ESTIMATE_ROUND_RANGE.max) {
    throw new RoomError('wrong-phase', `Pick between ${ESTIMATE_ROUND_RANGE.min} and ${ESTIMATE_ROUND_RANGE.max} questions.`);
  }
  return { ...state, phaseEndsAt: null, estimate: { ...game, totalRounds: rounds, round: 1, question: null, guesses: {}, result: null } };
}

function beginEstimateRound(state: RoomState, game: EstimateGame, now?: number): RoomState {
  return withDeadline({
    ...state,
    phase: 'prompt',
    estimate: { ...game, question: estimateQuestion(game.serial, game.round), guesses: {}, result: null },
  }, now);
}

/** Closest estimate pays 100, second 70, third 40 and the rest 10; ties share a rank. */
export function scoreEstimate(
  question: EstimateQuestion,
  guesses: Record<string, number>,
  players: Record<string, Player>,
): EstimateResult {
  const entries = Object.entries(guesses)
    .filter(([id, value]) => Object.hasOwn(players, id) && Number.isFinite(value))
    .map(([id, value]) => ({ id, error: Math.abs(value - question.answer) }))
    .sort((a, b) => a.error - b.error || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const errors = [...new Set(entries.map((e) => e.error))].sort((a, b) => a - b);
  const points: Record<string, number> = {};
  for (const entry of entries) {
    const rank = errors.indexOf(entry.error);
    points[entry.id] = rank === 0 ? 100 : rank === 1 ? 70 : rank === 2 ? 40 : 10;
  }
  return { question, order: entries.map((e) => e.id), points };
}

function stepEstimate(state: RoomState, now?: number): RoomState {
  const game = state.estimate!;
  switch (state.phase) {
    case 'lobby':
      return beginEstimateRound(state, game, now);
    case 'prompt':
      return withDeadline({ ...state, phase: 'answer' }, now);
    case 'answer': {
      const question = game.question;
      if (!question) throw new RoomError('wrong-phase', 'There is no question to score.');
      const result = scoreEstimate(question, game.guesses, state.players);
      const players: Record<string, Player> = Object.fromEntries(
        Object.entries(state.players).map(([id, p]) => {
          const pts = ownValue(result.points, id) ?? 0;
          return [id, pts === 0 ? p : { ...p, score: p.score + pts }];
        }),
      );
      return withDeadline({ ...state, players, phase: 'reveal', estimate: { ...game, result } }, now);
    }
    case 'reveal':
      return withDeadline({ ...state, phase: 'score' }, now);
    case 'score': {
      if (game.round < game.totalRounds) {
        return beginEstimateRound(state, { ...game, round: game.round + 1, question: null, guesses: {}, result: null }, now);
      }
      return withDeadline({
        ...state, phase: 'town', game: null, hotTakes: null, trivia: null, estimate: null, townEndsAt: null,
        players: respawn(state.players),
      }, now);
    }
    default:
      throw new RoomError('no-game', 'No Estimate It game is running.');
  }
}

export function advanceEstimate(
  state: RoomState,
  actor: HostActor,
  expect?: { phase: Phase; round: number; serial?: number },
  now?: number,
): RoomState {
  requireHost(state, actor);
  const game = state.estimate;
  if (state.game !== 'estimate-it' || !game) throw new RoomError('no-game', 'No Estimate It game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  return stepEstimate(state, now);
}

/** A phone locks in a numeric estimate, and may change it until the host reveals. */
export function submitEstimate(
  state: RoomState,
  id: string,
  value: number,
  expect?: { round: number; serial?: number },
): RoomState {
  const game = state.estimate;
  if (state.game !== 'estimate-it' || !game) throw new RoomError('no-game', 'No Estimate It game is running.');
  if (expect && (expect.round !== game.round || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That estimate was for an earlier question.');
  }
  if (state.phase !== 'answer') throw new RoomError('wrong-phase', 'Estimates are not open right now.');
  if (!playerOf(state, id)) throw new RoomError('no-such-player', 'Join the room before estimating.');
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new RoomError('bad-vote', 'Enter a number.');
  return { ...state, estimate: { ...game, guesses: { ...game.guesses, [id]: value } } };
}
