import { expect, test } from 'bun:test';
import { counterUpdate, esc, leaderBanner, playerList, roomUpdate } from './fragments.ts';
import { RINGS, bump, createRoom, join, move } from './room-state.ts';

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

test('the counter fragment swaps out of band and starts at zero', async () => {
  const html = await counterUpdate(createRoom('X'));
  expect(html).toContain('id="counter" hx-swap-oob="true"');
  expect(html).toContain('>0</output>');
  expect(html).toContain('Nobody has bumped it yet');
});

test('a bump renders the new count and who bumped it', async () => {
  let s = join(createRoom('X'), { id: 'a', name: 'Ana', avatar: '' }, 0);
  s = bump(s, 'a', 1);
  const html = await counterUpdate(s);
  expect(html).toContain('>1</output>');
  expect(html).toContain('Last bumped by Ana');
});

test('counter text a player typed is escaped through the engine', async () => {
  let s = join(createRoom('X'), { id: 'a', name: '<b>Bo & "x"</b>', avatar: '' }, 0);
  s = bump(s, 'a', 1);
  const html = await counterUpdate(s);
  expect(html).not.toContain('<b>');
  expect(html).toContain('Last bumped by &lt;b&gt;Bo &amp; "x"&lt;/b&gt;');
});

test('a long hostile name is cut to the name cap and still escaped', async () => {
  let s = join(createRoom('X'), { id: 'a', name: '<img src=x onerror=alert(1)>', avatar: '' }, 0);
  s = bump(s, 'a', 1);
  const html = await counterUpdate(s);
  expect(html).not.toContain('<img');
  expect(html).toContain('Last bumped by &lt;img src=x onerror=alert');
});

test('a bumper who has since left is shown as someone who left', async () => {
  const s = join(createRoom('X'), { id: 'a', name: 'Ana', avatar: '' }, 0);
  const stale = { ...s, counter: 1, lastBump: { playerId: 'gone', at: 1 } };
  expect(await counterUpdate(stale)).toContain('Last bumped by someone who left');
});

test('roomUpdate carries the town fragments and the counter', async () => {
  const html = await roomUpdate(join(createRoom('X'), { id: 'a', name: 'Ana', avatar: '' }, 0));
  expect(html).toContain('id="players"');
  expect(html).toContain('id="leader"');
  expect(html).toContain('id="toast-error"');
  expect(html).toContain('id="counter"');
});
