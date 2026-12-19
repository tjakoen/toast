import { expect, test } from 'bun:test';
import { esc, leaderBanner, playerList } from './fragments.ts';
import { RINGS, createRoom, join, move } from './room-state.ts';

test('player names are escaped', () => {
  const s = join(createRoom('X'), { id: 'a', name: '<img src=x onerror=alert(1)>', avatar: '"x' }, 0);
  const html = playerList(s);
  expect(html).not.toContain('<img');
  expect(html).toContain('&lt;img');
  expect(html).toContain('data-avatar="&quot;x"');
});

test('fragments swap out of band by id', () => {
  expect(playerList(createRoom('X'))).toContain('id="players" hx-swap-oob="true"');
});

test('the banner names the building, not the game id', () => {
  const oven = RINGS.find((r) => r.game === 'hot-takes')!;
  let s = join(createRoom('X'), { id: 'a', name: 'Ana', avatar: '' }, 0);
  s = move(s, 'a', oven.x, oven.y);
  expect(leaderBanner(s)).toContain('The Oven is leading, 1 of 1');
});

test('no votes hides the banner', () => {
  expect(leaderBanner(createRoom('X'))).toContain('hidden');
});

test('esc covers all five characters', () => {
  expect(esc(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
});
