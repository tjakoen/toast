import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CATALOG, allCovered, balanced, lineup } from './games.ts';
import { gamesDoc } from './games-doc.ts';
import { GAMES, MAX_PLAYERS, PLAYABLE, RINGS } from './room-state.ts';

describe('the game catalog', () => {
  test('every game in the town has an entry, once', () => {
    expect(allCovered()).toBe(true);
    expect(CATALOG.map((g) => g.id).sort()).toEqual([...GAMES].sort());
  });
  test('playable matches the room rules', () => {
    expect(CATALOG.filter((g) => g.status === 'playable').map((g) => g.id)).toEqual([...PLAYABLE]);
  });
  test('a building and its circle agree', () => {
    for (const g of CATALOG) {
      if (!g.building) continue;
      const ring = RINGS.find((r) => r.game === g.id);
      if (ring) expect(ring.building).toBe(g.building);
    }
  });
  for (const g of CATALOG) {
    test(`${g.title}: a sane player range, a team rule, host controls and a scene`, () => {
      const { min, ideal, soft } = g.players;
      expect(min).toBeGreaterThanOrEqual(2);
      expect(ideal[0]).toBeGreaterThanOrEqual(min);
      expect(ideal[1]).toBeGreaterThanOrEqual(ideal[0]);
      expect(ideal[1]).toBeLessThanOrEqual(soft);
      expect(soft).toBeLessThanOrEqual(30);
      expect(g.host.length).toBeGreaterThanOrEqual(2);
      for (const c of g.host) {
        expect(c.label.length).toBeGreaterThan(2);
        if (c.kind === 'choice') expect(c.options).toContain(c.default as string);
        if (c.kind === 'number') {
          expect(c.default as number).toBeGreaterThanOrEqual(c.min!);
          expect(c.default as number).toBeLessThanOrEqual(c.max!);
        }
      }
      expect(new Set(g.host.map((c) => c.key)).size).toBe(g.host.length);
      for (const text of Object.values(g.scene)) expect(text.length).toBeGreaterThan(12);
      expect(g.scene.interior + g.scene.board).not.toMatch(/\b(modal|panel|popup|overlay|button|dashboard)\b/i);
    });
  }
});

describe('turning a head count into a lineup', () => {
  test('balanced groups differ by at most one and add up', () => {
    for (let n = 1; n <= 200; n++) for (let k = 1; k <= 12; k++) {
      const g = balanced(n, k);
      expect(g.reduce((a, b) => a + b, 0)).toBe(n);
      expect(Math.max(...g) - Math.min(...g)).toBeLessThanOrEqual(1);
    }
  });
  test('every game handles every head count from 1 to a full room', () => {
    for (const g of CATALOG) for (let n = 1; n <= MAX_PLAYERS; n++) {
      const l = lineup(g.id, n);
      if (n < g.players.min) { expect(l.mode).toBe('too-few'); continue; }
      expect(l.note.length).toBeGreaterThan(5);
      const total = l.groups.reduce((a, b) => a + b, 0);
      expect(total).toBe(n);
      if (l.mode === 'one-table') expect(l.groups).toEqual([n]);
      if (l.mode === 'heats') for (const size of l.groups) expect(size).toBeLessThanOrEqual((g.beyond as { size: number }).size);
      if (l.mode === 'teams' && g.beyond.kind === 'teams') for (const size of l.groups) expect(size).toBeLessThanOrEqual(g.beyond.size);
      if (l.mode === 'teams' && g.beyond.kind === 'two-teams') expect(l.groups.length).toBe(2);
      if (l.mode === 'roles') expect(l.groups[1]).toBeGreaterThanOrEqual(1);
      if (n <= g.players.soft && g.beyond.kind !== 'two-teams' && g.beyond.kind !== 'scaled-roles') expect(l.mode).toBe('one-table');
    }
  });
  test('more than a room holds is refused', () => {
    expect(lineup('hot-takes', MAX_PLAYERS + 1).mode).toBe('too-many');
  });
  test('the examples people will see', () => {
    expect(lineup('clue-grid', 31).groups).toEqual([16, 15]);
    expect(lineup('trivia', 61)).toMatchObject({ mode: 'one-table', groups: [61] });
    expect(lineup('sketchy', 40).mode).toBe('heats');
    expect(lineup('who-broke-prod', 25).groups).toEqual([20, 5]);
    expect(lineup('hot-takes', 150).mode).toBe('one-table');
    expect(lineup('hot-takes', 2).note).toContain('1 more');
  });
});

describe('docs/games.md', () => {
  test('is the catalog, written out (run bun run games:doc when this fails)', () => {
    expect(readFileSync(new URL('../docs/games.md', import.meta.url), 'utf8')).toBe(gamesDoc());
  });
});
