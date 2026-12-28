import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// "Tokens only" (CLAUDE.md): pages read GRAIN and toast.css tokens, so a re-skin overrides tokens.
// A colour literal outside a token definition is a leak. The files below still hold some, so each has a
// ceiling that may only go down: add no new literal, and lower the ceiling when you remove one.
// Not counted: custom-property definitions, a literal used as the fallback inside var(--x, #abc),
// and pure black or white (with or without alpha), which are neutral shadows and highlights.
// The generated pages in public/town/ are not scanned; fix them in tools/town/gen.py and season.py.
//
// What remains is painted art, not theme chrome, and stays as literals on purpose:
//   tools/town/season.py   petals, snow, leaves, sparkles and sky tints of each season
//   tools/town/gen.py      the painted town scene (ground, water, sky, props); its UI colours are tokens
//   tools/town/live.py     the same scene colours for the live town
//   public/styles/room-kit.css, room.css   lit windows, firelight, chalk and furniture gradients in a room
//   public/town/arena*.js, town-sync.js    particle, confetti and platform colours
// A season or a painted room looks the same in every UI theme, so a theme token would be wrong for them.
// Everything else (plaques, buttons, text, borders) must use a token; the ceilings below only go down.

const ROOT = resolve(import.meta.dir, '..');

const CEILING: Record<string, number> = {
  'public/styles/room.css': 30,
  'public/styles/room-kit.css': 41,
  'public/styles/bakery.css': 2,
  'public/styles/modal.css': 4,
  'public/styles/play-page.css': 1,
  'public/styles/host-page.css': 0,
  'public/styles/toast.css': 0,
  'public/town/town.js': 0,
  'public/town/town-core.js': 5,
  'public/town/town-avatars.js': 0,
  'public/town/town-people.js': 0,
  'public/town/town-sync.js': 4,
  'public/town/town-view.js': 0,
  'public/town/town-walk.js': 0,
  'public/town/town-hud.js': 1,
  'public/town/arena.js': 9,
  'public/town/room.js': 2,
  'public/town/arena-core.js': 0,
  'public/town/arena-room.js': 2,
  'public/town/arena-fx.js': 4,
  'public/town/arena-play.js': 0,
  'public/town/arena-input.js': 0,
  'public/town/arena-fit.js': 0,
  'tools/town/gen.py': 43,
  'tools/town/season.py': 116,
  'tools/town/live.py': 11,
};

const COLOUR = /(?<![&\w])(?:#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b)|rgba?\([^)]*\)/g;
const FALLBACK = /var\(--[\w-]+,\s*(?:#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\))\s*\)/g;

function neutral(c: string): boolean {
  const v = c.toLowerCase().trim();
  if (['#000', '#000000', '#fff', '#ffffff'].includes(v)) return true;
  const m = v.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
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
