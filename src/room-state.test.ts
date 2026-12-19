import { describe, expect, test } from 'bun:test';
import { RINGS, RoomError, createRoom, join, leader, leave, makeRoomCode, move, startNextGame, tally } from './room-state.ts';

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
