import { describe, expect, test } from 'bun:test';
import { STATIONS } from './arena.ts';
import { validateScene } from './scene.ts';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

// Every room in public/rooms is a folder with a room.json. This keeps a room from naming a picture
// that was never cut, or placing a prop off the floor.
const ROOT = new URL('../public/rooms/', import.meta.url).pathname;
const ids = readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

describe('room manifests', () => {
  test('there is at least the bakery', () => expect(ids).toContain('bakery'));
  for (const id of ids) {
    const room = JSON.parse(readFileSync(`${ROOT}${id}/room.json`, 'utf8'));
    const has = (f: string) => existsSync(`${ROOT}${id}/${f}`);
    test(`${id}: the scene file is sound`, () => expect(validateScene(room)).toEqual([]));
    test(`${id}: every file it names exists`, () => {
      const files: string[] = [...Object.values<string>(room.bg)];
      for (const l of room.wall ?? []) { if (l.src) files.push(l.src); for (const t of Object.values<string>(l.themes ?? {})) files.push(t); }
      for (const p of room.floor ?? []) for (const part of p.parts ?? []) { if (part.src) files.push(part.src); if (part.ring) files.push(part.ring); }
      files.push('board.webp', 'tray.webp', 'chain.webp', 'fire-strip.webp', 'steam-strip.webp', 'dust.webp');
      expect(files.filter((f) => !has(f))).toEqual([]);
    });
    test(`${id}: wall layers sit on the screen and props sit on the floor`, () => {
      for (const l of room.wall ?? []) { expect(l.x).toBeGreaterThanOrEqual(0); expect(l.x + l.w).toBeLessThanOrEqual(1.01); expect(l.y).toBeGreaterThanOrEqual(0); }
      for (const p of room.floor ?? []) { expect(p.x + p.w).toBeGreaterThan(0); expect(p.x).toBeLessThan(1000); }
    });
    test(`${id}: every station has a part that plays it`, () => {
      const played = new Set<string>();
      for (const p of room.floor ?? []) for (const part of p.parts ?? []) if (part.station) played.add(part.station);
      for (const s of room.stations ?? []) { expect(played.has(s.id)).toBe(true); expect(s.x).toBeGreaterThan(0); expect(s.x).toBeLessThan(1000); }
    });
    if (id === 'bakery') test('bakery: the stations match the rules the server enforces', () => {
      expect(room.stations.map((s: { id: string; x: number; reach: number }) => ({ id: s.id, x: s.x, reach: s.reach }))).toEqual(STATIONS.map((s) => ({ id: s.id, x: s.x, reach: s.reach })));
    });
    test(`${id}: platforms stay inside their prop`, () => {
      for (const p of room.floor ?? []) for (const q of p.platforms ?? []) { expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.w).toBeLessThanOrEqual(100); expect(q.y).toBeGreaterThan(0); expect(q.y).toBeLessThanOrEqual(100); }
    });
  }
});

describe('scene check', () => {
  test('it names what is wrong in words', () => {
    expect(validateScene(null)).toEqual(['The scene is not an object.']);
    const bad = { id: 'Bad Id', title: '', games: [], bg: {}, board: { width: 2 }, floorY: 0.9, wall: [{ kind: 'nope', x: 0, y: 0, w: 1 }], stations: [{ id: 'oven', x: 5000, reach: 0 }], floor: [] };
    const errs = validateScene(bad);
    expect(errs.length).toBeGreaterThanOrEqual(8);
    expect(errs.join(' ')).toContain('unknown kind "nope"');
    expect(errs.join(' ')).toContain('no part that plays it');
  });
});
