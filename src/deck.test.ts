import { describe, expect, test } from 'bun:test';
import { drawIds, shuffleOptions, type DeckState } from './deck.ts';
import { advanceGame, createRoom, join, startGame } from './room-state.ts';
import { PLAYABLE_CATALOG } from './games.ts';
import type { GameId, RoomState } from './state-types.ts';

const ids = Array.from({ length: 10 }, (_, i) => `q${i}`);

describe('seeded decks', () => {
  test('nothing repeats until the whole deck has been shown', () => {
    let state: DeckState = { deckSeed: 7 };
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      const drawn = drawIds(state, 'deck', ids, 2);
      state = drawn.state;
      seen.push(...drawn.ids);
    }
    expect(new Set(seen).size).toBe(10);
    // Then the longest unseen come round first.
    expect(drawIds(state, 'deck', ids, 2).ids).toEqual(seen.slice(0, 2));
  });

  test('a seed fixes the order and another seed changes it', () => {
    const order = (deckSeed: number) => drawIds({ deckSeed }, 'deck', ids, 10).ids;
    expect(order(1)).toEqual(order(1));
    expect(order(1)).not.toEqual(order(2));
  });

  test('shuffled options keep the right answer right', () => {
    const question = { id: 'x', options: ['a', 'b', 'c', 'd'], answer: 2 };
    const positions = new Set<number>();
    for (let seed = 0; seed < 40; seed++) {
      const q = shuffleOptions(question, seed);
      expect(q.options[q.answer]).toBe('c');
      positions.add(q.answer);
    }
    expect(positions.size).toBe(4);
  });
});

const HOST = { hostKey: 'host-key-0123456789' };

function room(): RoomState {
  let s = createRoom('DECK', HOST.hostKey);
  for (const [i, name] of ['Ana', 'Ben', 'Cy', 'Dee'].entries()) {
    s = join(s, { id: name.toLowerCase(), name, avatar: 'toast-jam', seat: name.toLowerCase() }, i);
  }
  return s;
}

/** Plays one whole game with nobody answering and returns the content it showed. */
function play(state: RoomState, game: string): { state: RoomState; shown: string[] } {
  let s = startGame(state, HOST, game as GameId, {});
  const shown: string[] = [];
  for (let guard = 0; s.phase !== 'town' && guard < 200; guard++) {
    s = advanceGame(s, HOST, undefined, undefined);
    const live = s.gameStates?.[game] as { take?: { id: string }; question?: { id: string }; clue?: { id: string } } | undefined;
    const id = live?.take?.id ?? live?.question?.id ?? live?.clue?.id;
    if (s.phase === 'prompt' && id) shown.push(id);
  }
  return { state: s, shown };
}

describe('a second game in the same room', () => {
  for (const { id } of PLAYABLE_CATALOG) {
    test(`${id} shows nothing from the first one`, () => {
      const first = play(room(), id);
      const second = play(first.state, id);
      expect(first.shown.length).toBeGreaterThan(0);
      expect(second.shown.filter((x) => first.shown.includes(x))).toEqual([]);
    });
  }
});
