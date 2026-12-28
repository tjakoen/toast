import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

// The dependency direction in CLAUDE.md, enforced: state-types.ts is a leaf, the rules (room-state.ts
// and helpers.ts) import nothing above them, and no import cycle exists, type-only ones included.

const SRC = resolve(import.meta.dir);

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (path.endsWith('.ts') && !path.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

function importsOf(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const found: string[] = [];
  for (const m of text.matchAll(/^(?:import|export)\s[^'"]*?from\s+'(\.[^']+\.ts)'/gms)) {
    found.push(relative(SRC, resolve(dirname(file), m[1]!)));
  }
  return found;
}

const FILES = sourceFiles(SRC).map((f) => relative(SRC, f));
const GRAPH = new Map(FILES.map((f) => [f, importsOf(join(SRC, f))]));

describe('import direction', () => {
  test('no source file imports in a cycle', () => {
    const cycles: string[] = [];
    const state = new Map<string, 1 | 2>();
    const stack: string[] = [];
    const visit = (node: string): void => {
      state.set(node, 1);
      stack.push(node);
      for (const next of GRAPH.get(node) ?? []) {
        if (!GRAPH.has(next)) continue;
        if (state.get(next) === 1) cycles.push([...stack.slice(stack.indexOf(next)), next].join(' -> '));
        else if (!state.has(next)) visit(next);
      }
      stack.pop();
      state.set(node, 2);
    };
    for (const f of GRAPH.keys()) if (!state.has(f)) visit(f);
    expect(cycles).toEqual([]);
  });

  test('state-types.ts imports no rules, modules or views', () => {
    const allowed = new Set(['trivia.ts', 'estimate.ts', 'stack-trace.ts']);
    const bad = (GRAPH.get('state-types.ts') ?? []).filter((i) => !allowed.has(i));
    expect(bad).toEqual([]);
  });

  test('the rules never import the room, the worker, the fragments or the views', () => {
    const above = (i: string) => i === 'room.ts' || i === 'worker.ts' || i === 'fragments.ts' || i.startsWith('views/');
    for (const rule of ['room-state.ts', 'helpers.ts', 'state-types.ts', 'game-state.ts', 'game-module.ts']) {
      expect({ rule, bad: (GRAPH.get(rule) ?? []).filter(above) }).toEqual({ rule, bad: [] });
    }
    for (const f of FILES.filter((x) => x.startsWith('modules/'))) {
      expect({ f, bad: (GRAPH.get(f) ?? []).filter(above) }).toEqual({ f, bad: [] });
    }
  });

  test('the modules and views never import the room-state rules file', () => {
    const offenders = FILES.filter((f) => f.startsWith('views/') || f.startsWith('modules/'))
      .filter((f) => (GRAPH.get(f) ?? []).includes('room-state.ts'));
    expect(offenders).toEqual([]);
  });

  test('nothing in production imports the test helpers', () => {
    const offenders = FILES.filter((f) => f !== 'test-games.ts' && (GRAPH.get(f) ?? []).includes('test-games.ts'));
    expect(offenders).toEqual([]);
  });
});
