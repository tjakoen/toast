// The room's state and every rule that changes it. Pure: no I/O, no clock, no randomness of its
// own. The Durable Object in room.ts owns persistence and sockets and calls into this file, so
// every rule here is testable with plain bun test.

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
export const MAX_PLAYERS = 200;

export interface Player { id: string; name: string; avatar: string; x: number; y: number; joinedAt: number }

export interface Bump { playerId: string; at: number }

export interface RoomState {
  code: string;
  hostId: string | null;
  players: Record<string, Player>;
  phase: 'town' | 'playing';
  game: GameId | null;
  counter: number;
  lastBump: Bump | null;
}

/** Contracts fail loudly: a bad request is an error the caller shows, never a silent no-op. */
export class RoomError extends Error {
  constructor(readonly code: 'name-empty' | 'name-taken' | 'room-full' | 'no-such-player' | 'not-in-town', message: string) {
    super(message);
  }
}

export function createRoom(code: string): RoomState {
  return { code, hostId: null, players: {}, phase: 'town', game: null, counter: 0, lastBump: null };
}

/** A room stored by an older build can lack fields added since; fill them before the rules run. */
export type StoredRoom = Omit<RoomState, 'counter' | 'lastBump'> & Partial<Pick<RoomState, 'counter' | 'lastBump'>>;
export function hydrate(stored: StoredRoom): RoomState {
  return { ...stored, counter: stored.counter ?? 0, lastBump: stored.lastBump ?? null };
}

/** The M0 spike counter: any joined player raises it by one per request. */
export function bump(state: RoomState, id: string, now: number): RoomState {
  if (!state.players[id]) throw new RoomError('no-such-player', 'Join the room before bumping the counter.');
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
  const others = Object.values(state.players).filter((o) => o.id !== p.id);
  if (others.some((o) => o.name.toLowerCase() === name.toLowerCase())) {
    throw new RoomError('name-taken', `${name} is already here. Try another name.`);
  }
  if (!state.players[p.id] && others.length >= MAX_PLAYERS) throw new RoomError('room-full', 'This room is full.');
  const prev = state.players[p.id];
  const player: Player = prev
    ? { ...prev, name, avatar: p.avatar }
    : { id: p.id, name, avatar: p.avatar, x: SPAWN.x, y: SPAWN.y, joinedAt: now };
  return { ...state, hostId: state.hostId ?? p.id, players: { ...state.players, [p.id]: player } };
}

export function leave(state: RoomState, id: string): RoomState {
  if (!state.players[id]) return state; // a second close for the same socket is normal, not an error
  const { [id]: _gone, ...players } = state.players;
  // The host role passes to whoever has been here longest.
  const hostId = state.hostId === id
    ? (Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null)
    : state.hostId;
  return { ...state, players, hostId };
}

export function move(state: RoomState, id: string, x: number, y: number): RoomState {
  const p = state.players[id];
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
  return { ...state, phase: 'playing', game: lead?.game ?? hostPick };
}
