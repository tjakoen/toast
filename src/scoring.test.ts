import { expect, test } from 'bun:test';
import { speedBonus } from './helpers.ts';
import { scoreTrivia } from './modules/trivia.ts';

test('the speed bonus runs from 50 down to nothing over the answer clock', () => {
  expect(speedBonus(0, 0, 30)).toBe(50);
  expect(speedBonus(0, 15_000, 30)).toBe(25);
  expect(speedBonus(0, 45_000, 30)).toBe(0);
  expect(speedBonus(undefined, 1000, 30)).toBe(0);
});

test('only a right answer earns the bonus', () => {
  const question = { id: 'q', question: 'Q', options: ['a', 'b', 'c', 'd'], answer: 1 } as never;
  const players = { ana: {}, ben: {} } as never;
  const result = scoreTrivia(question, { ana: 1, ben: 0 }, players, { openedAt: 0, answeredAt: { ana: 3000, ben: 0 } });
  expect(result.points).toEqual({ ana: 145 });
});
