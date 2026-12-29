// The vote-ring labels sit in a row under their buildings. Two labels on nearly the same line must
// not run into each other, or the host screen reads as a pile of words.

import { describe, expect, test } from 'bun:test';
import townMap from './town-map.json';
import type { VoteRing } from './state-types.ts';

type Ring = VoteRing & { title: string };

// A label is about 18 world units per letter plus padding, and about 50 units tall, measured from
// the host screen. The estimate only has to be honest enough to catch two labels on top of each other.
const UNITS_PER_LETTER = 18;
const PADDING = 20;
const LABEL_HEIGHT = 55;

function box(ring: Ring) {
  const width = ring.title.length * UNITS_PER_LETTER + PADDING;
  return { game: ring.game, cx: ring.x + ring.labelDx, cy: ring.y + ring.ry * 0.62 + ring.labelDy, width };
}

describe('town vote labels', () => {
  test('no two labels on the same line overlap', () => {
    const boxes = (townMap.rings as Ring[]).map(box);
    const clashes: string[] = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!, b = boxes[j]!;
        if (Math.abs(a.cy - b.cy) >= LABEL_HEIGHT) continue;
        if (Math.abs(a.cx - b.cx) < (a.width + b.width) / 2) clashes.push(`${a.game} and ${b.game}`);
      }
    }
    expect(clashes).toEqual([]);
  });
});
