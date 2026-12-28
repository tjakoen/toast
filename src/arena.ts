// The arena: a side-view strip that runs under every game, so people waiting for the others have
// something to do. Toasts run, jump, punch each other, and pick up items. None of it touches the
// game's score; it is for fun. The phone moves its own toast ahead of the room (like the town) and
// the room keeps the limits: where a toast can stand, how fast it can go, how often it can punch.
//
// Pure rules, in the same style as room-state.ts: take a state, return a new one.

import { surfacesOf } from './scene.ts';
import { DEFAULT_ITEM_SPOTS, sceneForRoom, sceneForState } from './rooms.ts';
import { type ArenaBody, type Player, type RoomState } from './state-types.ts';
import { RoomError } from './room-state.ts';

export const ARENA = {
  /** The floor is this wide, in arena units. */
  w: 1000,
  /** The highest a toast can get: the top of a jump. */
  maxY: 300,
  /** A punch reaches this far in front of the puncher, and this far up or down. */
  reach: 95,
  reachY: 80,
  /** Time between punches, and how long a hit toast is dazed, in milliseconds. */
  cooldown: 450,
  stun: 800,
  /** How far a punch knocks a toast back, and the most a toast may move between two updates. */
  knock: 130,
  step: 170,
} as const;

/**
 * Things in the bakery a toast can do something with, standing in front of them: the counter bell
 * and the oven. Using them with empty hands makes a shared effect every screen shows, and it never
 * touches the score. Each one has a short wait so a held key cannot spam the room.
 */
/** The bakery's stations, kept as the default export for tests and older callers. */
export const STATIONS = sceneForRoom('bakery').stations as readonly { id: string; x: number; reach: number }[];
/** What a toast can stand on in the default room. */
export const SURFACES = surfacesOf(sceneForRoom('bakery'));
/** The most a jump rises, from the same numbers the screen uses (JUMP 760, GRAVITY 1900), plus a little give for lag. */
export const JUMP_RISE = 152 + 14;

/** The highest a toast at (x, fromY) can be after one update: the surface under it, plus a jump. Falling is always allowed. */
export function reachableY(x: number, fromY: number, surfaces = SURFACES): number {
  let base = 0;
  for (const s of surfaces) if (x >= s.x0 && x <= s.x1 && s.top <= fromY + 2 && s.top > base) base = s.top;
  return Math.min(ARENA.maxY, base + JUMP_RISE);
}

export const STATION_WAIT = 1200;

/** Where items appear, and how long a spot waits before it has a new one. */
export const ITEM_SPOTS: readonly { id: string; x: number; y: number }[] = DEFAULT_ITEM_SPOTS;
export const ITEM_WAIT = 12_000;
export const ITEMS = ['jam', 'butter'] as const;
export type Item = (typeof ITEMS)[number];

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(Math.max(Number.isFinite(n) ? n : lo, lo), hi);
}

function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The arena runs while a game does, and not in town, where the town itself is the playground. */
export function arenaOpen(state: RoomState): boolean {
  return state.phase !== 'town';
}

/** A toast that has not moved yet stands on the floor, spread by seat so none are stacked. */
export function bodyOf(p: Player): ArenaBody {
  return p.arena ?? { x: 80 + (hashOf(p.id) % 840), y: 0, f: 1, stunUntil: 0, punchAt: 0, item: null, hits: 0 };
}

export function stunned(b: ArenaBody, now: number): boolean {
  return now < b.stunUntil;
}

function withBody(state: RoomState, id: string, body: ArenaBody, extra?: Partial<RoomState>): RoomState {
  const p = state.players[id]!;
  return { ...state, ...extra, players: { ...state.players, [id]: { ...p, arena: body } } };
}

function seat(state: RoomState, id: string): Player {
  const p = state.players[id];
  if (!p) throw new RoomError('no-such-player', 'Join the room before playing in the arena.');
  if (!arenaOpen(state)) throw new RoomError('wrong-phase', 'The arena opens when a game starts.');
  return p;
}

/** Run and jump toward a point. A dazed toast cannot move. Walking onto an item spot picks it up. */
export function arenaMove(state: RoomState, id: string, x: number, y: number, face: number, now: number): RoomState {
  const p = seat(state, id);
  const b = bodyOf(p);
  if (stunned(b, now)) return p.arena ? state : withBody(state, id, b);
  const scene = sceneForState(state);
  const surfaces = surfacesOf(scene);
  const itemSpots = scene.items ?? ITEM_SPOTS;
  let nx = clamp(x, 0, ARENA.w);
  const dx0 = clamp(x, 0, ARENA.w);
  const ny = Math.min(clamp(y, 0, ARENA.maxY), Math.max(reachableY(dx0, b.y, surfaces), b.y));
  const dx = nx - b.x;
  if (Math.abs(dx) > ARENA.step) nx = b.x + Math.sign(dx) * ARENA.step;
  const f: 1 | -1 = face < 0 ? -1 : 1;
  let body: ArenaBody = { ...b, x: nx, y: ny, f };
  let spots = state.arenaSpots;
  if (!body.item) {
    const spot = itemSpots.find((s) => Math.abs(s.x - nx) < 46 && Math.abs(s.y - ny) < 60 && (spots?.[s.id] ?? 0) <= now);
    if (spot) {
      const pick = ITEMS[(hashOf(id) + Math.floor(now / 1000)) % ITEMS.length]!;
      body = { ...body, item: pick };
      spots = { ...spots, [spot.id]: now + ITEM_WAIT };
    }
  }
  if (body.x === b.x && body.y === b.y && body.f === b.f && body.item === b.item && p.arena) return state;
  return withBody(state, id, body, spots === state.arenaSpots ? undefined : { arenaSpots: spots });
}

/** Punch the nearest toast in front. A hit daze it and knocks it back. A punch at air still plays. */
export function arenaPunch(state: RoomState, id: string, now: number): RoomState {
  const p = seat(state, id);
  const me = bodyOf(p);
  if (stunned(me, now) || now - me.punchAt < ARENA.cooldown) return state;
  let target: { id: string; d: number } | null = null;
  for (const [oid, o] of Object.entries(state.players)) {
    if (oid === id || !o.online) continue;
    const ob = bodyOf(o);
    const ahead = (ob.x - me.x) * me.f;
    if (ahead < -15 || ahead > ARENA.reach || Math.abs(ob.y - me.y) > ARENA.reachY) continue;
    if (!target || ahead < target.d) target = { id: oid, d: ahead };
  }
  let next = withBody(state, id, { ...me, punchAt: now, hits: me.hits + (target ? 1 : 0) });
  if (target) {
    const o = next.players[target.id]!;
    const ob = bodyOf(o);
    next = withBody(next, target.id, { ...ob, x: clamp(ob.x + me.f * ARENA.knock, 0, ARENA.w), stunUntil: now + ARENA.stun, item: ob.item });
  }
  return next;
}

/** Use the item in hand. Jam splats everyone nearby away, butter slides you forward. */
export function arenaUse(state: RoomState, id: string, now: number): RoomState {
  const p = seat(state, id);
  const me = bodyOf(p);
  if (stunned(me, now)) return state;
  if (!me.item) {
    // Empty hands: work whatever station the toast is standing in front of.
    const st = sceneForState(state).stations.find((t) => Math.abs(t.x - me.x) <= t.reach && me.y < 90);
    if (!st || now - (state.stations?.[st.id] ?? 0) < STATION_WAIT) return state;
    return { ...state, stations: { ...state.stations, [st.id]: now } };
  }
  if (me.item === 'butter') {
    return withBody(state, id, { ...me, item: null, x: clamp(me.x + me.f * 260, 0, ARENA.w) });
  }
  let next = withBody(state, id, { ...me, item: null });
  for (const [oid, o] of Object.entries(state.players)) {
    if (oid === id || !o.online) continue;
    const ob = bodyOf(o);
    const away = ob.x - me.x;
    if (Math.abs(away) > 260 || Math.abs(ob.y - me.y) > 160) continue;
    next = withBody(next, oid, { ...ob, x: clamp(ob.x + (away >= 0 ? 1 : -1) * 190, 0, ARENA.w), stunUntil: now + 600 });
  }
  return next;
}
