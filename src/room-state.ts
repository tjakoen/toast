// The room's state and every rule that changes it. Pure: no I/O, no clock, no randomness of its
// own. The Durable Object in room.ts owns persistence and sockets and calls into this file, so
// every rule here is testable with plain bun test.

import { HOT_TAKES } from './hot-takes.ts';

export const GAMES = [
  'hot-takes', 'bad-answers', 'trivia', 'category-clash', 'estimate-it', 'stack-trace',
  'commit-roulette', 'who-said-it', 'two-truths', 'top-answers', 'on-the-scale', 'clue-grid',
  'sketchy', 'coding-race', 'who-broke-prod', 'the-toasties',
] as const;
export type GameId = (typeof GAMES)[number];

/** A building's vote circle in town, in world units (the same 2200 x 1500 plane the town draws). */
export interface VoteRing { game: GameId; building: string; x: number; y: number; rx: number; ry: number }

// Each building is one game.
export const RINGS: readonly VoteRing[] = [
  { game: 'hot-takes', building: 'The Oven', x: 470, y: 880, rx: 150, ry: 110 },
  { game: 'category-clash', building: 'Town Hall', x: 1100, y: 470, rx: 120, ry: 60 },
  { game: 'on-the-scale', building: 'Market Scales', x: 1430, y: 870, rx: 120, ry: 90 },
  { game: 'trivia', building: 'Library', x: 545, y: 470, rx: 110, ry: 60 },
  { game: 'clue-grid', building: 'Post Office', x: 1500, y: 470, rx: 110, ry: 60 },
  { game: 'sketchy', building: 'Icing Studio', x: 1810, y: 470, rx: 110, ry: 60 },
  { game: 'who-said-it', building: 'Gossip Café', x: 790, y: 860, rx: 110, ry: 70 },
  { game: 'top-answers', building: 'Bandstand', x: 1700, y: 860, rx: 110, ry: 70 },
  { game: 'bad-answers', building: 'Crumb Club', x: 880, y: 1320, rx: 110, ry: 60 },
  { game: 'who-broke-prod', building: 'Cellar Door', x: 1100, y: 1400, rx: 100, ry: 50 },
  { game: 'estimate-it', building: 'Windmill', x: 290, y: 470, rx: 100, ry: 55 },
  { game: 'the-toasties', building: 'Toastie Hall', x: 1540, y: 1300, rx: 100, ry: 45 },
];

export const WORLD = { w: 2200, h: 1500 } as const;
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
] as const;
const HALLOWEEN_TAKES = [
  'Homemade costumes are always better than store-bought costumes.',
  'The best haunted house is funny before it gets scary.',
  'Chocolate beats every other kind of Halloween candy.',
  'A pumpkin is better painted than carved.',
  'A costume party should have a theme everyone can ignore.',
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

export interface RoomState {
  code: string;
  theme: RoomTheme;
  hostId: string | null;
  /** The host screen's secret key, reserved when the room is created and kept in that browser. */
  hostKey: string | null;
  /** How many Hot Takes games this room has started; the next game gets this plus one. */
  gameCount: number;
  players: Record<string, Player>;
  phase: Phase;
  game: GameId | null;
  counter: number;
  lastBump: Bump | null;
  hotTakes: HotTakesGame | null;
}

/** Contracts fail loudly: a bad request is an error the caller shows, never a silent no-op. */
export class RoomError extends Error {
  constructor(
    readonly code:
      | 'name-empty' | 'name-taken' | 'room-full' | 'no-such-player' | 'not-in-town'
      | 'not-host' | 'wrong-phase' | 'no-game' | 'take-empty' | 'bad-vote' | 'author-cannot-vote' | 'stale',
    message: string,
  ) {
    super(message);
  }
}

export function createRoom(code: string, hostKey: string | null = null): RoomState {
  return {
    code, theme: 'oven', hostId: null, hostKey, gameCount: 0, players: {}, phase: 'town', game: null,
    counter: 0, lastBump: null, hotTakes: null,
  };
}

/** A room stored by an older build can lack fields added since; fill them before the rules run. */
export type StoredPlayer = Omit<Player, 'score' | 'online'> & Partial<Pick<Player, 'score' | 'online'>>;
type StoredHotTakes = Omit<HotTakesGame, 'serial'> & { serial?: number };

export type StoredRoom = Omit<RoomState, 'counter' | 'lastBump' | 'players' | 'phase' | 'hotTakes' | 'hostKey' | 'gameCount' | 'theme'> & {
  theme?: RoomTheme;
  counter?: number;
  lastBump?: Bump | null;
  phase?: Phase | 'playing';
  hotTakes?: StoredHotTakes | null;
  hostKey?: string | null;
  gameCount?: number;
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

export function join(state: RoomState, p: { id: string; name: string; avatar: string }, now: number): RoomState {
  const name = p.name.trim().slice(0, MAX_NAME);
  if (!name) throw new RoomError('name-empty', 'Pick a name first.');
  const prev = playerOf(state, p.id);
  const others = Object.values(state.players).filter((o) => o.id !== p.id);
  if (others.some((o) => o.name.toLowerCase() === name.toLowerCase())) {
    throw new RoomError('name-taken', `${name} is already here. Try another name.`);
  }
  if (!prev && others.length >= MAX_PLAYERS) throw new RoomError('room-full', 'This room is full.');
  const player: Player = prev
    ? { ...prev, name, avatar: p.avatar, online: true }
    : { id: p.id, name, avatar: p.avatar, x: SPAWN.x, y: SPAWN.y, joinedAt: now, score: 0, online: true };
  return { ...state, hostId: state.hostId ?? p.id, players: { ...state.players, [p.id]: player } };
}

/** Explicit leave removes the seat and passes the host role to the longest-standing player. */
export function leave(state: RoomState, id: string): RoomState {
  if (!playerOf(state, id)) return state; // a second close for the same socket is normal, not an error
  const { [id]: _gone, ...players } = state.players;
  const hostId = state.hostId === id
    ? (Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null)
    : state.hostId;
  return { ...state, players, hostId };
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

export function inRing(r: VoteRing, x: number, y: number): boolean {
  const dx = (x - r.x) / r.rx, dy = (y - r.y) / r.ry;
  return dx * dx + dy * dy <= 1;
}

/** Who stands in which circle. A player in no circle has not voted. */
export function tally(state: RoomState): Map<GameId, string[]> {
  const out = new Map<GameId, string[]>();
  for (const p of Object.values(state.players)) {
    const ring = RINGS.find((r) => inRing(r, p.x, p.y));
    if (ring) out.set(ring.game, [...(out.get(ring.game) ?? []), p.id]);
  }
  return out;
}

/** The leading game: most players, ties broken by catalog order so the result never flickers. */
export function leader(state: RoomState): { game: GameId; count: number; total: number } | null {
  const t = tally(state);
  let best: { game: GameId; count: number } | null = null;
  for (const game of GAMES) {
    const count = t.get(game)?.length ?? 0;
    if (count > 0 && (!best || count > best.count)) best = { game, count };
  }
  return best && { ...best, total: Object.keys(state.players).length };
}

/** When the town timer ends: the leader wins, or the host's pick when nobody voted. */
export function startNextGame(state: RoomState, hostPick: GameId): RoomState {
  const lead = leader(state);
  return { ...state, phase: 'lobby', game: lead?.game ?? hostPick };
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
  const order = playerOrder(state);
  if (order.length === 0) throw new RoomError('no-such-player', 'Someone has to join before a game can start.');
  if (mode === 'split' && order.length < 2) {
    throw new RoomError('wrong-phase', 'Split Decision needs at least two players so someone can vote.');
  }
  const totalRounds = options.rounds ?? (mode === 'split' ? Math.min(order.length * 2, 12) : CLASSIC_ROUNDS);
  if (!Number.isInteger(totalRounds) || totalRounds < 1) throw new RoomError('wrong-phase', 'Rounds must be a positive number.');
  const serial = state.gameCount + 1;
  return {
    ...state,
    gameCount: serial,
    phase: 'lobby',
    game: 'hot-takes',
    hotTakes: {
      serial, mode, round: 1, totalRounds, take: null,
      authorId: mode === 'split' ? authorForRound(state, 1) : null,
      votes: {}, result: null,
    },
  };
}

function beginRound(state: RoomState, game: HotTakesGame): RoomState {
  if (game.mode === 'classic') {
    return {
      ...state,
      phase: 'prompt',
      hotTakes: { ...game, take: classicTake(game.round, state.theme), authorId: null, votes: {}, result: null },
    };
  }
  const authorId = authorForRound(state, game.round);
  return {
    ...state,
    phase: 'prompt',
    hotTakes: { ...game, take: null, authorId, votes: {}, result: null },
  };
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

/** The host moves the game to its next phase. In Split Decision's prompt, the author's submit does it. */
export function advanceHotTakes(
  state: RoomState,
  actor: HostActor,
  expect?: { phase: Phase; round: number; serial?: number },
): RoomState {
  requireHost(state, actor);
  const game = state.hotTakes;
  if (state.game !== 'hot-takes' || !game) throw new RoomError('no-game', 'No Hot Takes game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  switch (state.phase) {
    case 'lobby':
      return beginRound(state, game);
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
        return {
          ...state,
          phase: 'prompt',
          hotTakes: { ...game, take: null, authorId, votes: {}, result: null },
        };
      }
      return { ...state, phase: 'answer', hotTakes: { ...game, votes: {}, result: null } };
    case 'answer': {
      const take = game.take;
      if (!take) throw new RoomError('wrong-phase', 'There is no take to reveal.');
      const result = scoreHotTakes(game.mode, take, game.votes, state.players);
      const scored = applyRoundPoints(state, result);
      return { ...scored, phase: 'reveal', hotTakes: { ...game, result } };
    }
    case 'reveal':
      return { ...state, phase: 'score' };
    case 'score': {
      if (game.round < game.totalRounds) {
        return beginRound(state, { ...game, round: game.round + 1, take: null, authorId: null, votes: {}, result: null });
      }
      return { ...state, phase: 'town', game: null, hotTakes: null };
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
  return {
    ...state,
    phase: 'answer',
    hotTakes: {
      ...game,
      take: { id: `split-${game.round}-${id}`, text: clean, authorId: id },
      votes: {},
      result: null,
    },
  };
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
