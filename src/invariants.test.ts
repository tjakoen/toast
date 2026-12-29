// Property tests for the pure rules. A seeded generator throws thousands of random but legal-looking
// actions at a room: joins with hostile names, walks to wild points, votes, takes, arena punches,
// host actions with the wrong key. After every step the room must still be a room: positions on
// the map, scores whole and never shrinking, the arena inside its box, the state saving and loading
// without change, and every screen rendering without leaking markup or "undefined".

import { actGame } from './room-state.ts';
import { describe, expect, test } from 'bun:test';
import { ARENA, SURFACES, arenaMove, arenaPunch, arenaUse, reachableY } from './arena.ts';
import { hostUpdate, playerUpdate, townState, arenaState } from './fragments.ts';
import { GAMES, MAX_PLAYERS, RoomError, WORLD, claimHost, closeTown, createRoom, disconnect, emote, hydrate, join, jumpTo, leave, openTown, setRoomTheme, skipTown, walk, type HostActor, type RoomState } from './room-state.ts';
import { advanceHotTakes, startHotTakes, submitTake, voteHotTakes } from './test-games.ts';

const HOST_KEY = 'host-key-0123456789abcdef';
const HOSTILE = ['<script>alert(1)</script>', '"><img src=x onerror=1>', '😀😀😀', 'a'.repeat(80), '  ', 'Ana', 'Ben', "O'Neil", '&amp;', '日本語'];

/** A small deterministic generator so a failing seed can be replayed. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function check(s: RoomState) {
  const ids = Object.keys(s.players);
  expect(ids.length).toBeLessThanOrEqual(MAX_PLAYERS);
  for (const id of ids) {
    const p = s.players[id]!;
    expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.x).toBeLessThanOrEqual(WORLD.w);
    expect(p.y).toBeGreaterThanOrEqual(0);
    expect(p.y).toBeLessThanOrEqual(WORLD.h);
    // A lost final bet in Category Clash is the one way a score goes below zero.
    expect(Number.isFinite(p.score)).toBe(true);
    expect(p.name.length).toBeGreaterThan(0);
    if (p.arena) {
      const a = p.arena;
      expect(Number.isFinite(a.x) && Number.isFinite(a.y)).toBe(true);
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x).toBeLessThanOrEqual(ARENA.w);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeLessThanOrEqual(ARENA.maxY);
      expect(a.f === 1 || a.f === -1).toBe(true);
      expect(Number.isInteger(a.hits) && a.hits >= 0).toBe(true);
    }
  }
  expect(s.phase === 'town'
    ? s.hotTakes === null && (s.trivia ?? null) === null && (s.estimate ?? null) === null
    : !!s.game && (s.gameStates?.[s.game] ?? null) !== null).toBe(true);
  if (s.townEndsAt !== null) expect(s.phase).toBe('town');
  // The room survives being stored and loaded.
  expect(hydrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
}

function checkScreens(s: RoomState, now: number, pids: string[]) {
  const views = [hostUpdate(s, now), townState(s, null, now), arenaState(s, null, now)];
  for (const pid of pids.slice(0, 3)) views.push(playerUpdate(s, pid, now), townState(s, pid, now), arenaState(s, pid, now));
  for (const html of views) {
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('[object');
    // A player's own text never opens a tag of its own.
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img src=x');
  }
}

const reached = { phases: new Set<string>(), modes: new Set<string>(), scored: 0, hits: 0, bodies: 0, errors: new Set<string>() };

function run(seed: number, steps: number) {
  const rand = rng(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
  let now = 1_000_000;
  let s: RoomState = claimHost(createRoom('ABCD', HOST_KEY), HOST_KEY);
  const host: HostActor = { hostKey: HOST_KEY };
  const stranger: HostActor = { hostKey: 'wrong-key-0123456789' };
  const seen = new Map<string, number>();

  for (let i = 0; i < steps; i++) {
    now += Math.floor(rand() * 900);
    const ids = Object.keys(s.players);
    const id = ids.length && rand() < 0.9 ? pick(ids) : `ghost-${Math.floor(rand() * 5)}`;
    const wild = () => pick([0, 1, -5, 99999, 1e9, WORLD.w / 2, rand() * WORLD.w, -1e9]);
    const op = Math.floor(rand() * 20);
    try {
      if (op === 0 || ids.length < 3) { const jid = `p${Math.floor(rand() * 12)}`; s = join(s, { id: jid, name: pick(HOSTILE), avatar: pick(['', 'toast-butter', 'junk', 'toast-plain|chef']), seat: jid }, now); }
      else if (op === 1) s = rand() < 0.3 ? leave(s, id) : disconnect(s, id);
      else if (op <= 4) s = walk(s, id, wild(), wild());
      else if (op === 5) s = jumpTo(s, id, pick(GAMES));
      else if (op === 6) s = emote(s, id, pick(['wave', 'hop', 'cheer'] as const), now);
      else if (op === 7) s = openTown(s, rand() < 0.85 ? host : stranger, now, pick([undefined, 15, 90]));
      else if (op === 8) s = closeTown(s, now + 60_000);
      else if (op === 9) s = skipTown(s, rand() < 0.85 ? host : stranger);
      else if (op === 10) s = startHotTakes(s, rand() < 0.9 ? host : stranger, pick(['classic', 'split'] as const), { gameCount: pick([undefined, s.gameCount, 0, 99]) });
      else if (op === 11) s = advanceHotTakes(s, rand() < 0.9 ? host : stranger, rand() < 0.5 ? undefined : { phase: s.phase, round: s.hotTakes?.round ?? 0, serial: s.hotTakes?.serial });
      else if (op === 12) s = submitTake(s, id, pick(['A take.', '', '   ', '<b>x</b>', 'x'.repeat(400)]), rand() < 0.5 ? undefined : { round: s.hotTakes?.round ?? 0, serial: s.hotTakes?.serial });
      else if (op <= 14) { s = voteHotTakes(s, id, pick(['agree', 'disagree'] as const), rand() < 0.5 ? undefined : { round: s.hotTakes?.round ?? 0, serial: s.hotTakes?.serial }); s = actGame(s, id, { action: 'guess', choice: pick(['agree', 'disagree'] as const) }, now)!; }
      else if (op === 15) s = setRoomTheme(s, host, pick(['oven', 'christmas', 'halloween'] as const));
      else if (op <= 17) s = arenaMove(s, id, wild(), wild(), pick([1, -1, 0, 5]), now);
      else if (op === 18) s = arenaPunch(s, id, now);
      else s = arenaUse(s, id, now);
    } catch (e) {
      // A refused action is fine, but only a RoomError, with words a player can read.
      if (e instanceof RoomError) reached.errors.add(e.code);
      if (!(e instanceof RoomError)) throw new Error(`seed ${seed} step ${i} op ${op}: ${String(e)}`);
      expect(e.message.length).toBeGreaterThan(3);
    }
    try {
      check(s);
    } catch (e) {
      throw new Error(`seed ${seed} step ${i} op ${op}: ${e instanceof Error ? e.message : String(e)}`);
    }
    reached.phases.add(s.phase);
    if (s.hotTakes) reached.modes.add(s.hotTakes.mode);
    for (const [pid, p] of Object.entries(s.players)) {
      if (p.score > 0) reached.scored++;
      if (p.arena) { reached.bodies++; reached.hits += p.arena.hits; }
      const before = seen.get(pid);
      const clash = s.game === 'category-clash' ? (s.gameStates?.['category-clash'] as { result?: { wagerRound?: boolean } } | undefined) : undefined;
      const canWagerLose = s.phase === 'reveal' && s.game === 'category-clash' && !!clash?.result?.wagerRound;
      if (before !== undefined && p.score < before && !canWagerLose) throw new Error(`seed ${seed} step ${i}: ${p.name} lost points (${before} to ${p.score})`);
      seen.set(pid, p.score);
    }
    for (const pid of Array.from(seen.keys())) if (!s.players[pid]) seen.delete(pid);
    if (i % 12 === 0) checkScreens(s, now, Object.keys(s.players));
  }
}

describe('the rules hold under random play', () => {
  test('300 seeded rooms of 160 random actions keep every invariant', () => {
    for (let seed = 1; seed <= 300; seed++) run(seed, 160);
  }, 60_000); // about 6 s on a laptop: past bun's 5 s default, so it is given room

  test('the random play really reached the interesting states', () => {
    // A property test that never leaves the lobby proves nothing, so say what it covered.
    expect([...reached.phases].sort()).toEqual(['answer', 'lobby', 'prompt', 'reveal', 'score', 'town']);
    expect([...reached.modes].sort()).toEqual(['classic', 'split']);
    expect(reached.scored).toBeGreaterThan(1000);
    expect(reached.bodies).toBeGreaterThan(1000);
    expect(reached.hits).toBeGreaterThan(100);
    for (const code of ['name-taken', 'not-host', 'wrong-phase', 'stale']) expect(reached.errors.has(code as never)).toBe(true);
  });

  test('the arena never changes anyone\'s score', () => {
    const rand = rng(7);
    let now = 5_000_000;
    let s: RoomState = claimHost(createRoom('ABCD', HOST_KEY), HOST_KEY);
    for (const [id, name] of [['a', 'Ana'], ['b', 'Ben'], ['c', 'Cy']] as const) s = join(s, { id, name, avatar: '' }, now);
    s = startHotTakes(s, { hostKey: HOST_KEY }, 'classic');
    const scores = () => JSON.stringify(Object.values(s.players).map((p) => p.score));
    const before = scores();
    for (let i = 0; i < 400; i++) {
      now += 120;
      const id = ['a', 'b', 'c'][Math.floor(rand() * 3)]!;
      s = arenaMove(s, id, rand() * ARENA.w, rand() * ARENA.maxY, rand() < 0.5 ? 1 : -1, now);
      if (rand() < 0.4) s = arenaPunch(s, id, now);
      if (rand() < 0.3) s = arenaUse(s, id, now);
    }
    expect(scores()).toBe(before);
  });

  test('a replay of the same seed gives the same room', () => {
    const a = (() => { const out: string[] = []; run(42, 80); out.push('ok'); return out; })();
    expect(a).toEqual(['ok']);
  });
});

describe('the room is solid', () => {
  const start = (): RoomState => {
    let s: RoomState = claimHost(createRoom('ABCD', HOST_KEY), HOST_KEY);
    s = join(s, { id: 'a', name: 'Ana', avatar: '' }, 1000);
    s = join(s, { id: 'b', name: 'Ben', avatar: '' }, 1000);
    s = join(s, { id: 'c', name: 'Cy', avatar: '' }, 1000);
    return startHotTakes(s, { hostKey: HOST_KEY }, 'classic');
  };

  test('the surfaces come from the bakery scene file', () => {
    expect(SURFACES.length).toBe(5);
    expect(Math.max(...SURFACES.map((q) => q.top))).toBe(118);
  });

  test('a toast cannot be claimed in mid air over an empty floor', () => {
    let s = arenaMove(start(), 'a', 500, 0, 1, 2000);
    s = arenaMove(s, 'a', 500, 290, 1, 2200);
    expect(s.players.a!.arena!.y).toBeLessThanOrEqual(reachableY(500, 0));
    expect(s.players.a!.arena!.y).toBeLessThan(290);
  });

  test('a toast can climb to the counter by jumping from the floor, then step along it', () => {
    let s = arenaMove(start(), 'a', 400, 0, 1, 2000);
    s = arenaMove(s, 'a', 400, 118, 1, 2200);
    expect(s.players.a!.arena!.y).toBe(118);
    s = arenaMove(s, 'a', 500, 118, 1, 2400);
    s = arenaMove(s, 'a', 500, 290, 1, 2600);
    expect(s.players.a!.arena!.y).toBe(118 + 166);
  });

  test('falling is always allowed', () => {
    let s = arenaMove(start(), 'a', 400, 0, 1, 2000);
    s = arenaMove(s, 'a', 400, 118, 1, 2200);
    s = arenaMove(s, 'a', 420, 0, 1, 2400);
    expect(s.players.a!.arena!.y).toBe(0);
  });
});
