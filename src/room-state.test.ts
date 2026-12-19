import { describe, expect, test } from 'bun:test';
import { RINGS, RoomError, bump, createRoom, hydrate, join, leader, leave, makeRoomCode, move, startNextGame, tally } from './room-state.ts';

const oven = RINGS.find((r) => r.game === 'hot-takes')!;
const hall = RINGS.find((r) => r.game === 'category-clash')!;

function room(...names: string[]) {
  let s = createRoom('PRDK');
  names.forEach((n, i) => { s = join(s, { id: n.toLowerCase(), name: n, avatar: 'toast-jam' }, i); });
  return s;
}

describe('join', () => {
  test('first player becomes host and spawns outside every circle', () => {
    const s = room('Ana');
    expect(s.hostId).toBe('ana');
    expect(tally(s).size).toBe(0);
  });
  test('names are trimmed and capped', () => {
    const s = join(createRoom('X'), { id: 'a', name: '  ' + 'x'.repeat(40) + ' ', avatar: '' }, 0);
    expect(s.players.a!.name.length).toBe(24);
  });
  test('an empty name fails loudly', () => {
    expect(() => join(createRoom('X'), { id: 'a', name: '   ', avatar: '' }, 0)).toThrow(RoomError);
  });
  test('a taken name fails loudly, case-insensitively', () => {
    expect(() => join(room('Ana'), { id: 'b', name: 'ana', avatar: '' }, 1)).toThrow('already here');
  });
  test('rejoining keeps your place in town', () => {
    let s = move(room('Ana'), 'ana', oven.x, oven.y);
    s = join(s, { id: 'ana', name: 'Ana', avatar: 'toast-choco' }, 9);
    expect(s.players.ana!.x).toBe(oven.x);
    expect(s.players.ana!.avatar).toBe('toast-choco');
  });
});

describe('leave', () => {
  test('host passes to the longest-standing player', () => {
    const s = leave(room('Ana', 'Ben', 'Carla'), 'ana');
    expect(s.hostId).toBe('ben');
  });
  test('leaving twice is harmless', () => {
    const s = leave(room('Ana'), 'ana');
    expect(leave(s, 'ana')).toBe(s);
  });
});

describe('voting by standing in a circle', () => {
  test('the circle with most players leads', () => {
    let s = room('Ana', 'Ben', 'Carla');
    s = move(s, 'ana', oven.x, oven.y);
    s = move(s, 'ben', oven.x + 20, oven.y);
    s = move(s, 'carla', hall.x, hall.y);
    expect(leader(s)).toEqual({ game: 'hot-takes', count: 2, total: 3 });
  });
  test('ties go to catalog order, so the leader never flickers', () => {
    let s = room('Ana', 'Ben');
    s = move(s, 'ana', hall.x, hall.y);
    s = move(s, 'ben', oven.x, oven.y);
    expect(leader(s)?.game).toBe('hot-takes');
  });
  test('moves are clamped to the town', () => {
    const s = move(room('Ana'), 'ana', -50, 99999);
    expect([s.players.ana!.x, s.players.ana!.y]).toEqual([0, 1500]);
  });
  test('walking before joining fails loudly', () => {
    expect(() => move(createRoom('X'), 'ghost', 1, 1)).toThrow(RoomError);
  });
  test('nobody voted: the host pick runs', () => {
    expect(startNextGame(room('Ana'), 'trivia').game).toBe('trivia');
  });
  test('no walking once a game is running', () => {
    const s = startNextGame(room('Ana'), 'trivia');
    expect(() => move(s, 'ana', 1, 1)).toThrow('A game is running');
  });
});

describe('the counter', () => {
  test('a new room starts at zero with no last bump', () => {
    const s = createRoom('X');
    expect(s.counter).toBe(0);
    expect(s.lastBump).toBeNull();
  });
  test('a joined player bumps it by one and is recorded as last', () => {
    const s = bump(room('Ana', 'Ben'), 'ben', 42);
    expect(s.counter).toBe(1);
    expect(s.lastBump).toEqual({ playerId: 'ben', at: 42 });
  });
  test('twenty phones each bump once and the count is twenty', () => {
    let s = createRoom('X');
    for (let i = 0; i < 20; i++) s = join(s, { id: `p${i}`, name: `Phone ${i}`, avatar: '' }, i);
    for (let i = 0; i < 20; i++) s = bump(s, `p${i}`, 100 + i);
    expect(s.counter).toBe(20);
    expect(s.lastBump?.playerId).toBe('p19');
  });
  test('bumping before joining fails loudly', () => {
    expect(() => bump(createRoom('X'), 'ghost', 0)).toThrow(RoomError);
    expect(() => bump(room('Ana'), 'ghost', 0)).toThrow('Join the room before bumping');
  });
  test('bump returns a new state and leaves the old one alone', () => {
    const before = room('Ana');
    const after = bump(before, 'ana', 1);
    expect(before.counter).toBe(0);
    expect(after.counter).toBe(1);
    expect(after).not.toBe(before);
  });
  test('a room stored before the counter existed loads at zero and can bump', () => {
    const { counter: _counter, lastBump: _lastBump, ...old } = room('Ana');
    const s = hydrate(old);
    expect(s.counter).toBe(0);
    expect(s.lastBump).toBeNull();
    expect(bump(s, 'ana', 1).counter).toBe(1);
  });
});

describe('room codes', () => {
  test('four letters, no vowels or look-alikes', () => {
    let i = 0;
    const code = makeRoomCode(() => (i++ * 0.37) % 1);
    expect(code).toMatch(/^[BCDFGHJKMNPQRSTVWXZ]{4}$/);
  });
});

describe('every circle is in the town and none overlap', () => {
  test('rings sit inside the world', () => {
    for (const r of RINGS) {
      expect(r.x - r.rx).toBeGreaterThanOrEqual(0);
      expect(r.y + r.ry).toBeLessThanOrEqual(1500);
    }
  });
  test('ring centres do not fall in another ring', () => {
    for (const a of RINGS) for (const b of RINGS) {
      if (a === b) continue;
      const dx = (a.x - b.x) / b.rx, dy = (a.y - b.y) / b.ry;
      expect(dx * dx + dy * dy).toBeGreaterThan(1);
    }
  });
});
