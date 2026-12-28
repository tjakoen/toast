import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// "Tokens only" (CLAUDE.md): pages read GRAIN and toast.css tokens, so a re-skin overrides tokens.
// A colour literal outside a token definition is a leak. The files below still hold some, so each has a
// ceiling that may only go down: add no new literal, and lower the ceiling when you remove one.
// Not counted: custom-property definitions, a literal used as the fallback inside var(--x, #abc),
// and pure black or white (with or without alpha), which are neutral shadows and highlights.
// The generated pages in public/town/ are not scanned; fix them in tools/town/gen.py and season.py.

const ROOT = resolve(import.meta.dir, '..');

const CEILING: Record<string, number> = {
  'public/styles/room.css': 49,
  'public/styles/room-kit.css': 45,
  'public/styles/bakery.css': 34,
  'public/styles/modal.css': 6,
  'public/styles/play-page.css': 2,
  'public/styles/host-page.css': 2,
  'public/styles/toast.css': 1,
  'public/town/town.js': 2,
  'public/town/town-core.js': 12,
  'public/town/town-avatars.js': 0,
  'public/town/town-people.js': 0,
  'public/town/town-sync.js': 7,
  'public/town/town-view.js': 0,
  'public/town/town-walk.js': 0,
  'public/town/town-hud.js': 7,
  'public/town/arena.js': 18,
  'public/town/room.js': 2,
  'public/town/arena-core.js': 0,
  'public/town/arena-room.js': 3,
  'public/town/arena-fx.js': 4,
  'public/town/arena-play.js': 0,
  'public/town/arena-input.js': 0,
  'public/town/arena-fit.js': 0,
  'tools/town/gen.py': 73,
  'tools/town/season.py': 116,
  'tools/town/live.py': 20,
};

const COLOUR = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|rgba?\([^)]*\)/g;
const FALLBACK = /var\(--[\w-]+,\s*(?:#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\))\s*\)/g;

function neutral(c: string): boolean {
  const v = c.toLowerCase().replace(/\s+/g, '');
  if (['#000', '#000000', '#fff', '#ffffff'].includes(v)) return true;
  const m = v.match(/^rgba?\((\d+)[, ](\d+)[, ](\d+)/);
  return !!m && ((m[1] === '0' && m[2] === '0' && m[3] === '0') || (m[1] === '255' && m[2] === '255' && m[3] === '255'));
}

export function leaksIn(path: string): string[] {
  const found: string[] = [];
  for (const line of readFileSync(resolve(ROOT, path), 'utf8').split('\n')) {
    if (/^\s*--[\w-]+\s*:/.test(line)) continue;
    for (const c of line.replace(FALLBACK, '').matchAll(COLOUR)) if (!neutral(c[0])) found.push(c[0]);
  }
  return found;
}

describe('tokens only', () => {
  for (const [path, ceiling] of Object.entries(CEILING)) {
    test(`${path} holds exactly ${ceiling} colour literals`, () => {
      const leaks = leaksIn(path);
      if (process.env.PRINT_TOKEN_COUNTS) console.log(path, leaks.length);
      // Exact on purpose: a fixed leak must lower the ceiling here, so it cannot creep back in.
      expect(leaks.length).toBe(ceiling);
    });
  }

  test('no other hand-written stylesheet carries a colour literal', () => {
    const { readdirSync } = require('node:fs') as typeof import('node:fs');
    const sheets = readdirSync(resolve(ROOT, 'public/styles')).filter((f) => f.endsWith('.css')).map((f) => `public/styles/${f}`);
    const unlisted = sheets.filter((s) => !(s in CEILING) && leaksIn(s).length > 0);
    expect(unlisted).toEqual([]);
  });
});
