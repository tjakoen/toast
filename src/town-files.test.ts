import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The town client is split by job so each file can be read in one sitting. A file that grows past the
// cap should be split again, not given a bigger cap.

const DIR = resolve(import.meta.dir, '../public/town');
const CAP = 400;
// Still to split. A ceiling here may only go down, and the entry goes when the file is under the cap.
const KNOWN_LONG: Record<string, number> = { 'arena.js': 532 };

describe('town client files', () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));

  test('no town script is longer than the cap', () => {
    const long = files
      .map((f) => ({ f, lines: readFileSync(resolve(DIR, f), 'utf8').split('\n').length }))
      .filter((x) => x.lines > (KNOWN_LONG[x.f] ?? CAP));
    expect(long).toEqual([]);
  });

  test('every town module imports only files that exist', () => {
    for (const f of files) {
      const text = readFileSync(resolve(DIR, f), 'utf8');
      for (const m of text.matchAll(/^import\s[^'"]*from\s+'(\.\/[^']+)'/gm)) {
        expect({ f, target: m[1]!, exists: files.includes(m[1]!.slice(2)) }).toEqual({ f, target: m[1]!, exists: true });
      }
    }
  });
});
