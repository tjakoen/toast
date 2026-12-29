import { CATALOG } from './games.ts';
import { describe, expect, test } from 'bun:test';
import { counterUpdate, esc, leaderBanner, playerList, roomUpdate } from './fragments.ts';
import { RINGS, bump, createRoom, join, move } from './room-state.ts';
import type { RoomState } from './state-types.ts';
import { sessionPodium, winnerLine } from './views/shared.ts';

test('player names are escaped', () => {
  const s = join(createRoom('X'), { id: 'a', name: '<img src=x onerror=alert(1)>', avatar: '"x' }, 0);
  const html = playerList(s);
  expect(html).not.toContain('<img');
  expect(html).toContain('&lt;img');
  expect(html).toContain('data-avatar="toast-butter"'); // an unknown avatar never reaches the page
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

// Hot Takes host and phone fragments.
import { disconnect } from './room-state.ts';
import { advanceEstimate, advanceHotTakes, advanceTrivia, answerTrivia, startEstimate, startHotTakes, startTrivia, submitEstimate, submitTake, voteHotTakes as castVote } from './test-games.ts';
import { actGame } from './room-state.ts';
import { scoreboard, seatMascot } from './views/shared.ts';
const HOST_KEY = 'host-key-0123456789';
const HOST = { hostKey: HOST_KEY };
import { arenaState, errorUpdate, fmtPoints, hostStage, hostUpdate, playerStage, playerUpdate, townState, viewFor } from './fragments.ts';
import { emote, jumpTo, openTown } from './room-state.ts';

/** A player's whole turn: the vote, and a guess that the room thinks the same. */
const voteHotTakes: typeof castVote = (s, id, choice, expect) =>
  actGame(castVote(s, id, choice, expect), id, { action: 'guess', choice, round: expect?.round, serial: expect?.serial }, undefined)!;

function hotTakesRoom(...names: string[]) {
  let s = createRoom('PRDK', HOST_KEY);
  names.forEach((n, i) => { s = join(s, { id: n.toLowerCase(), name: n, avatar: 'toast-jam', seat: n.toLowerCase() }, i); });
  return s;
}

test('host lobby offers both Hot Takes modes and a phone gets the ready screen', async () => {
  const town = hostUpdate(hotTakesRoom('Ana', 'Ben', 'Carla'));
  expect(town).toContain('name="t" value="start_game"');
  expect(town).toContain('name="id" value="hot-takes"');
  expect(town).toContain('Start Split Decision');
  const s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
  const host = hostUpdate(s, 5);
  expect(host).toContain('id="stage" hx-swap-oob="true"');
  expect(host).toContain('Lobby');
  expect(host).toContain('Start round 1');
  const phone = playerUpdate(s, 'ben', 5);
  expect(phone).toContain('Get ready');
  expect(phone).toContain('Your score: <strong>0</strong>');
  expect(await viewFor(s, 'host', null, 5)).toBe(host);
  expect(await viewFor(s, 'play', 'ben', 5)).toBe(phone);
});

test('host prompt and phone prompt show the take escaped', async () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Bo', 'Carla'), HOST, 'split');
  s = advanceHotTakes(s, HOST);
  s = submitTake(s, 'ana', 'Ship on Fridays & <script>alert(1)</script>');
  const host = hostStage(s);
  expect(host).toContain('Ship on Fridays &amp; &lt;script&gt;');
  expect(host).not.toContain('<script>');
  expect(host).toContain('Written by Ana');
  const phone = playerStage(s, 'bo');
  expect(phone).toContain('Ship on Fridays &amp;');
  expect(phone).not.toContain('<script>');
  expect(phone).toContain('Agree');
  expect(phone).toContain('Disagree');
});

test('the phone answer view hides the tally until reveal', async () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
  s = advanceHotTakes(advanceHotTakes(s, HOST), HOST);
  s = voteHotTakes(voteHotTakes(voteHotTakes(s, 'ana', 'agree'), 'ben', 'agree'), 'carla', 'disagree');
  const phone = playerStage(s, 'ana');
  expect(phone).toContain('You voted Agree');
  expect(phone).not.toContain('class="bars"');
  expect(phone).not.toContain('3 of 3');
  expect(hostStage(s)).toContain('3 of 3 voted');
});

test('the reveal shows points on host and phone, including the minority bonus', async () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
  s = advanceHotTakes(advanceHotTakes(s, HOST), HOST);
  s = voteHotTakes(voteHotTakes(voteHotTakes(s, 'ana', 'agree'), 'ben', 'agree'), 'carla', 'disagree');
  s = advanceHotTakes(s, HOST);
  const host = hostStage(s);
  expect(host).toContain('Agree</span> <strong>2</strong>');
  expect(host).toContain('Disagree</span> <strong>1</strong>');
  expect(host).toContain('Ana +100');
  const carla = playerStage(s, 'carla');
  expect(carla).toContain('You earned <strong>+0</strong>');
  const ana = playerStage(s, 'ana');
  expect(ana).toContain('You earned <strong>+100</strong>');
});

test('Split Decision author writes on their phone and sits out the vote', async () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'split');
  s = advanceHotTakes(s, HOST);
  const author = playerStage(s, 'ana');
  expect(author).toContain('Write a take that splits the room');
  expect(author).toContain('name="t" value="act"');
  expect(author).toContain('name="action" value="take"');
  expect(author).not.toContain('value="vote"');
  expect(playerStage(s, 'ben')).toContain('Ana is writing a take');
  s = submitTake(s, 'ana', 'Tabs over spaces.');
  expect(playerStage(s, 'ana')).toContain('sit this vote out');
  expect(playerStage(s, 'ana')).not.toContain('value="vote"');
  expect(playerStage(s, 'ben')).toContain('value="vote"');
});

test('a Split Decision tie shows DEAD EVEN and the author 300 points', async () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'split');
  s = advanceHotTakes(s, HOST);
  s = submitTake(s, 'ana', 'Tabs over spaces.');
  s = voteHotTakes(voteHotTakes(s, 'ben', 'agree'), 'carla', 'disagree');
  s = advanceHotTakes(s, HOST);
  expect(hostStage(s)).toContain('DEAD EVEN');
  expect(hostStage(s)).toContain('Ana scores <strong>+300</strong>');
  expect(playerStage(s, 'ana')).toContain('Your take scored <strong>+300</strong>');
  expect(playerStage(s, 'ana')).toContain('DEAD EVEN');
});

test('the score view sorts the session leaderboard and highlights you', async () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
  s = advanceHotTakes(advanceHotTakes(s, HOST), HOST);
  s = voteHotTakes(voteHotTakes(voteHotTakes(s, 'ana', 'agree'), 'ben', 'agree'), 'carla', 'disagree');
  s = advanceHotTakes(advanceHotTakes(s, HOST), HOST);
  const host = hostStage(s);
  expect(host.indexOf('Ana')).toBeLessThan(host.indexOf('Carla'));
  expect(host).toContain('<span class="gain">+100</span>');
  expect(host).not.toContain('you</span>');
  const carla = playerStage(s, 'carla');
  expect(carla).toContain('you</span>');
  expect(carla).toContain('Your score: <strong>0</strong>');
});

test('an unjoined phone view asks for a name and never throws', () => {
  expect(playerStage(createRoom('X'), null)).toContain('Join the room');
  expect(playerStage(createRoom('X'), 'ghost')).toContain('Join the room');
  expect(playerStage(createRoom('X'), null)).not.toContain('data-joined');
  expect(playerStage(hotTakesRoom('Ana'), 'ana')).toContain('data-joined="true"');
});

test('the player view escapes a hostile player name in the waiting line', () => {
  let s = join(createRoom('X', HOST_KEY), { id: 'bo', name: '<img src=x onerror=alert(1)>', avatar: '' }, 0);
  s = join(s, { id: 'ana', name: 'Ana', avatar: '' }, 1);
  s = join(s, { id: 'carla', name: 'Carla', avatar: '' }, 2);
  s = startHotTakes(s, HOST, 'split');
  s = advanceHotTakes(s, HOST);
  const phone = playerStage(s, 'ana');
  expect(phone).not.toContain('<img');
  expect(phone).toContain('&lt;img src=x onerror=alert is writing a take');
});


test('the host sees a dropped Split Decision author and can pass the round on', async () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'split');
  s = advanceHotTakes(s, HOST);
  s = disconnect(s, 'ana');
  expect(hostStage(s)).toContain('Ana dropped out');
  expect(hostStage(s)).toContain('Pick an online writer');
  const passed = advanceHotTakes(s, HOST);
  expect(passed.hotTakes!.authorId).toBe('ben');
  expect(playerStage(passed, 'ben')).toContain('Write a take that splits the room');
});

test('scores display exact tenths without floating point noise', () => {
  expect(fmtPoints(300)).toBe('300');
  expect(fmtPoints(300 * 6 / 7)).toBe('257.1');
  expect(fmtPoints(240)).toBe('240');
});

test('errors swap inside the existing alert so the join form can return', () => {
  const html = errorUpdate('<bad>');
  expect(html).toContain('hx-swap-oob="innerHTML"');
  expect(html).toContain('&lt;bad&gt;');
  expect(html).not.toContain('<bad>');
});


test('the host waits instead of showing a writer button when nobody is online', () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'split');
  s = disconnect(disconnect(disconnect(s, 'ana'), 'ben'), 'carla');
  s = advanceHotTakes(s, HOST);
  const host = hostStage(s);
  expect(host).toContain('Waiting for a writer');
  expect(host).toContain('Nobody is online right now');
  expect(host).not.toContain('Pick an online writer');
  expect(host).not.toContain('Finish game');
});

test('a reconnected player sees waiting and the host can pick an online writer', () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'split');
  s = disconnect(disconnect(disconnect(s, 'ana'), 'ben'), 'carla');
  s = advanceHotTakes(s, HOST);
  expect(s.hotTakes!.authorId).toBeNull();
  s = join(s, { id: 'ben', name: 'Ben', avatar: 'toast-jam', seat: 'ben' }, 5);
  expect(playerStage(s, 'ben')).toContain('Waiting for a writer');
  expect(hostStage(s)).toContain('Pick an online writer');
  s = advanceHotTakes(s, HOST);
  expect(playerStage(s, 'ben')).toContain('Write a take that splits the room');
});

test('a player named constructor does not look like they already voted', () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'constructor', 'Ben'), HOST, 'classic', { rounds: 1 });
  s = advanceHotTakes(advanceHotTakes(s, HOST), HOST);
  const phone = playerStage(s, 'constructor');
  expect(phone).toContain('Pick both');
  expect(phone).not.toContain('You voted');
  expect(phone).not.toContain('&#39;constructor&#39;');
});

describe('the town fragment', () => {
  const stand = (s: ReturnType<typeof hotTakesRoom>) => jumpTo(s, 'ben', 'hot-takes');

  test('carries every toast, escaped, with its place, its emote and the circle counts', () => {
    let s = join(createRoom('PRDK', HOST_KEY), { id: 'a', name: '<img src=x onerror=alert(1)>', avatar: 'toast-strawberry.beanie' }, 0);
    s = emote(stand(join(s, { id: 'ben', name: 'Ben', avatar: 'toast-avocado' }, 1)), 'ben', 'wave', 900);
    const html = townState(s, null, 1000);
    expect(html).toContain('id="town-state" hx-swap-oob="true" hidden data-phase="town"');
    expect(townState(s, 'ben', 1000)).toContain('data-you="ben"');
    expect(html).toContain('data-n="&lt;img src=x onerror=alert"'); // escaped, and cut at the 24 letter name limit
    expect(html).not.toContain('<img');
    expect(html).toContain('data-a="toast-strawberry.beanie"');
    expect(html).toContain('data-e="wave" data-et="900"');
    expect(html).toContain('<b data-g="hot-takes" data-c="1"></b>');
    expect(html).toContain('data-lead="hot-takes" data-lead-count="1" data-total="2"');
  });

  test('says when the vote closes, in the server clock, so every screen counts the same seconds', () => {
    const open = openTown(hotTakesRoom('Ana', 'Ben'), HOST, 10_000, 30);
    expect(townState(open, null, 12_000)).toContain('data-now="12000" data-ends="40000"');
    expect(townState(hotTakesRoom('Ana'), null, 1)).toContain('data-ends=""');
  });

  test('outside the town it carries only the phase, so a game screen pays nothing for it', () => {
    const lobby = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
    const html = townState(lobby, 'ben', 1);
    expect(html).toContain('data-phase="lobby"');
    expect(html).not.toContain('<i ');
    expect(html).not.toContain('<b ');
  });

  test('both screens get it with their own view, and a phone is told who it is', async () => {
    const s = hotTakesRoom('Ana', 'Ben');
    expect(await viewFor(s, 'host', null, 7)).toContain('id="town-state"');
    expect(await viewFor(s, 'play', 'ana', 7)).toContain('data-you="ana"');
    expect(await viewFor(s, 'counter', null, 7)).not.toContain('town-state');
  });

  test('the host tray offers the vote with a length, then lets the host end it early', () => {
    const closed = hostUpdate(hotTakesRoom('Ana'), 1);
    expect(closed).toContain('name="t" value="town_open"');
    expect(closed).toContain('name="seconds"');
    const open = hostUpdate(openTown(hotTakesRoom('Ana'), HOST, 0), 1);
    expect(open).toContain('name="t" value="town_skip"');
    expect(open).not.toContain('value="town_open"');
  });

  test('the vote button is disabled until someone is in town', () => {
    expect(hostStage(createRoom('EMPT'))).toContain('class="primary" disabled>Start the vote');
    expect(hostStage(hotTakesRoom('Ana'))).toContain('class="primary">Start the vote');
  });
});

describe('the arena fragment', () => {
  test('is switched off in town and lists every toast, escaped, in a game', () => {
    expect(arenaState(hotTakesRoom('Ana'), null, 1)).toContain('data-on="0"');
    const game = startHotTakes(hotTakesRoom('<b>Ana</b>', 'Ben', 'Carla'), HOST, 'classic');
    const html = arenaState(game, 'ben', 5000);
    expect(html).toContain('data-on="1"');
    expect(html).toContain('data-you="ben" data-now="5000"');
    expect(html).toContain('data-room="bakery"');
    expect(html).toContain('data-n="&lt;b&gt;Ana&lt;/b&gt;"');
    expect(html).not.toContain('<b>Ana');
    expect(html.match(/<i /g)?.length).toBe(3);
    expect(html.match(/<b data-s=/g)?.length).toBe(5);
  });

  test('rides on both screens\' updates during a game', () => {
    const game = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
    expect(hostUpdate(game, 5)).toContain('id="arena-state"');
    expect(playerUpdate(game, 'ana', 5)).toContain('data-you="ana"');
  });
});

describe('the host theme picker', () => {
  test('choosing a theme applies it without a second click, because the town hides the Apply button', () => {
    const state = createRoom('ABCD', 'host-key-0123456789abcdef');
    const html = hostStage(state);
    expect(html).toContain('name="theme" onchange="this.form.requestSubmit()"');
    expect(html).toContain('Apply theme');
    for (const label of ['The Oven', 'Valentines', 'Easter', 'Halloween', 'Christmas']) expect(html).toContain(`>${label}</option>`);
  });
});

describe('a phone is sent its own corner of the room, not all of it', () => {
  const crowd = (n: number) => {
    let s = createRoom('CROW', HOST_KEY);
    for (let i = 0; i < n; i++) s = join(s, { id: `p${i}`, name: `Player ${i}`, avatar: '' }, i);
    // Spread the crowd across the whole map, a long way apart.
    const players = Object.fromEntries(Object.values(s.players).map((p, i) => [p.id, { ...p, x: 100 + (i % 20) * 100, y: 100 + Math.floor(i / 20) * 260 }]));
    return { ...s, players };
  };
  const count = (html: string) => (html.match(/<i data-id=/g) ?? []).length;

  test('the host still sees everyone, a phone sees itself and its neighbours only', () => {
    const s = crowd(150);
    expect(count(townState(s, null, 0))).toBe(150);
    const phone = townState(s, 'p37', 0);
    expect(phone).toContain('data-id="p37"');
    expect(count(phone)).toBeLessThanOrEqual(30);
    expect(count(phone)).toBeGreaterThan(1);
    expect(phone.length).toBeLessThan(townState(s, null, 0).length / 4);
  });
  test('nobody far away is in a phone view, and the order is stable', () => {
    const s = crowd(150);
    const view = townState(s, 'p0', 0);
    expect(view).not.toContain('data-id="p149"');
    expect(townState(s, 'p0', 5)).toBe(view.replace('data-now="0"', 'data-now="5"'));
  });
  test('a far toast moving does not change a phone view, a near one does', () => {
    const s = crowd(150);
    const strip = (h: string) => h.replace(/data-now="\d+"/g, '');
    const before = strip(townState(s, 'p0', 0));
    const far = { ...s, players: { ...s.players, p149: { ...s.players.p149!, x: s.players.p149!.x + 10 } } };
    expect(strip(townState(far, 'p0', 0))).toBe(before);
    const near = { ...s, players: { ...s.players, p1: { ...s.players.p1!, x: s.players.p1!.x + 10 } } };
    expect(strip(townState(near, 'p0', 0))).not.toBe(before);
  });
  test('the arena trims a phone the same way and keeps the host whole', () => {
    let s = startHotTakes(crowd(100), { hostKey: HOST_KEY }, 'classic');
    s = { ...s, players: Object.fromEntries(Object.values(s.players).map((p, i) => [p.id, { ...p, arena: { x: (i * 10) % 1000, y: 300, f: 1 as const, stunUntil: 0, punchAt: 0, item: null, hits: 0 } }])) };
    expect(count(arenaState(s, null, 0))).toBe(100);
    const phone = arenaState(s, 'p0', 0);
    expect(count(phone)).toBeLessThanOrEqual(24);
    expect(phone).toContain('data-id="p0"');
  });
});

describe('the chalkboard in the bakery', () => {
  test('the lobby board chalks the range, the lineup and the catalog settings', () => {
    let s = createRoom('CHLK', HOST_KEY);
    for (let i = 0; i < 12; i++) s = join(s, { id: `p${i}`, name: `P${i}`, avatar: '' }, i);
    const html = hostStage(startHotTakes(s, { hostKey: HOST_KEY }, 'classic'));
    expect(html).toContain('class="chalk-setup"');
    expect(html).toContain('Hot Takes · 3 to 30 players, best 6 to 24');
    expect(html).toContain('<select name="mode"');
    expect(html).toContain('<option value="classic" selected>Classic</option>');
    expect(html).toContain('<option value="5" selected>5</option>');
    expect(html).toContain('Content pack');
    expect(html).toContain('12 here:');
  });
  test('too few toasts is chalked as a warning, not hidden', () => {
    let s = createRoom('CHLK', HOST_KEY);
    for (const id of ['a', 'b', 'c']) s = join(s, { id, name: id.toUpperCase(), avatar: '' }, 0);
    s = startHotTakes(s, { hostKey: HOST_KEY }, 'classic');
    s = { ...s, players: { ...s.players, b: { ...s.players.b!, online: false }, c: { ...s.players.c!, online: false } } };
    const html = hostStage(s);
    expect(html).toContain('chalk-lineup warn');
  });
});

describe('audit screens: final podium, live eligibility and offline seats', () => {
  test('the last score screen names the winner and heads back to town', () => {
    let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('prompt');
    expect(hostStage(s)).not.toContain('Back to town');
    s = advanceHotTakes(s, HOST);
    s = voteHotTakes(s, 'ana', 'agree');
    s = voteHotTakes(s, 'ben', 'agree');
    s = voteHotTakes(s, 'carla', 'disagree');
    s = advanceHotTakes(s, HOST);
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('score');
    expect(hostStage(s)).toContain('Back to town');
    expect(hostStage(s)).toContain('It’s a tie: Ana and Ben');
    expect(playerStage(s, 'ana')).toContain('It’s a tie: Ana and Ben');
  });
  test('the answer counter ignores offline players so it can reach its total', () => {
    let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
    s = advanceHotTakes(s, HOST);
    s = advanceHotTakes(s, HOST);
    s = voteHotTakes(s, 'ana', 'agree');
    s = disconnect(s, 'carla');
    expect(hostStage(s)).toContain('1 of 2 voted');
  });
  test('an offline seat gets a Remove button in the host lobby, and too few players disables start', () => {
    let s = hotTakesRoom('Ana', 'Ben');
    s = disconnect(s, 'ben');
    const town = hostStage(s);
    expect(town).toContain('name="t" value="kick"');
    expect(town).toContain('Remove');
    expect(town).toContain('Hot Takes needs at least 3 toasts');
    expect(town).toContain('disabled>Start Hot Takes');
  });
});

test('seat mascots use the plain toast base and wear every season accessory', () => {
  const base = '/art/toast-butter-body.webp';
  expect(seatMascot('oven')).toContain(base);
  expect(seatMascot('oven')).not.toContain('seat-hat');
  expect(seatMascot('christmas')).toContain('seat-hat-santa');
  expect(seatMascot('halloween')).toContain('seat-hat-witch');
  expect(seatMascot('valentines')).toContain('seat-hat-valentines-headband');
  expect(seatMascot('easter')).toContain('seat-hat-easter-bunny-ears');
  expect(seatMascot('valentines')).not.toContain('toast-jam-body');
});

describe('Trivia screens', () => {
  test('the town offers Start Trivia and the lobby lets the host set the question count', () => {
    const town = hostStage(hotTakesRoom('Ana', 'Ben'));
    expect(town).toContain('name="id" value="trivia"');
    expect(town).toContain('Start Trivia');
    for (const g of CATALOG.filter((x) => x.status === 'playable')) expect(town).toContain(g.title);
    let s = startTrivia(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, { rounds: 5 });
    const lobby = hostStage(s);
    expect(lobby).toContain('Trivia · Round 1 of 5');
    expect(lobby).toContain('name="t" value="configure_game"');
    expect(lobby).toContain('name="id" value="trivia"');
    expect(lobby).toContain('<option value="5" selected>5</option>');
    expect(lobby).toContain('Start round 1');
    expect(playerStage(s, 'ana')).toContain('Get ready');
  });
  test('the host reads the question and progress, the phone answers, and the reveal marks the right option', () => {
    let s = startTrivia(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, { rounds: 3 });
    s = advanceTrivia(s, HOST);
    const q = s.trivia!.question!;
    const hostPrompt = hostStage(s);
    expect(hostPrompt).toContain(esc(q.text));
    expect(hostPrompt).not.toContain('class="correct"');
    expect(playerStage(s, 'ana')).toContain('Answers open in a moment');
    s = advanceTrivia(s, HOST);
    expect(hostStage(s)).toContain('0 of 3 answered');
    const phone = playerStage(s, 'ana');
    expect(phone).toContain('name="t" value="act"');
    expect(phone).toContain('name="action" value="answer"');
    expect((phone.match(/class="answer-choice/g) ?? []).length).toBe(4);
    s = answerTrivia(s, 'ana', q.answer);
    expect(hostStage(s)).toContain('1 of 3 answered');
    expect(playerStage(s, 'ana')).toContain(`You picked ${['A', 'B', 'C', 'D'][q.answer]}`);
    s = advanceTrivia(s, HOST);
    const hostReveal = hostStage(s);
    expect(hostReveal).toContain('class="correct"');
    expect(hostReveal).toContain('<strong class="count">1</strong>');
    expect(playerStage(s, 'ana')).toContain('You got it!');
    expect(playerStage(s, 'ben')).toContain('You did not answer');
    expect(playerStage(s, 'ben')).not.toContain('You got it!');
  });
  test('the last Trivia score screen names the winner and returns to town', () => {
    let s = startTrivia(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, { rounds: 3 });
    for (let r = 1; r <= 3; r++) {
      s = advanceTrivia(s, HOST);
      const q = s.trivia!.question!;
      s = advanceTrivia(s, HOST);
      s = answerTrivia(s, 'ana', q.answer);
      s = advanceTrivia(s, HOST);
      s = advanceTrivia(s, HOST);
    }
    expect(s.phase).toBe('score');
    expect(hostStage(s)).toContain('Ana wins with 300!');
    expect(hostStage(s)).toContain('Back to town');
    expect(playerStage(s, 'ben')).toContain('Ana wins with 300!');
  });
});

test('the host lobby has an auto-advance switch that reflects the room state', () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
  expect(hostStage(s)).toContain('name="t" value="set_auto"');
  expect(hostStage(s)).toContain('<option value="1" selected>On</option>');
  const off = { ...s, autoAdvance: false };
  expect(hostStage(off)).toContain('<option value="0" selected>Off</option>');
  const t = startTrivia(hotTakesRoom('Ana', 'Ben'), HOST, { rounds: 3 });
  expect(hostStage(t)).toContain('name="t" value="set_auto"');
  // The stage carries the server deadline so the client clock can count down.
  const timed = { ...t, phaseEndsAt: 123456 };
  expect(hostStage(timed)).toContain('data-phase-ends="123456"');
  expect(playerStage(timed, 'ana')).toContain('data-phase-ends="123456"');
  const prompt = { ...t, phase: 'prompt' as const, phaseEndsAt: 123456 };
  expect(hostStage(prompt)).toContain('data-phase-total="60"');
  expect(playerStage(prompt, 'ana')).toContain('data-phase-total="60"');
  const noTimer = { ...t, phaseEndsAt: null };
  expect(hostStage(noTimer)).toContain('data-phase-ends=""');
  expect(hostStage(noTimer)).toContain('data-phase-total=""');
});

test('the host lobby has an auto-reveal switch and it defaults on', () => {
  const s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
  expect(hostStage(s)).toContain('name="t" value="set_auto_reveal"');
  expect(hostStage(s)).toContain('Reveal when all voted <select name="on" onchange="this.form.requestSubmit()"><option value="1" selected>On</option><option value="0">Off</option>');
  expect(hostStage({ ...s, autoReveal: false })).toContain('<option value="0" selected>Off</option>');
});

test('the town fragment names the game that just started for the door transition', () => {
  const t = startTrivia(hotTakesRoom('Ana', 'Ben'), HOST, { rounds: 3 });
  expect(townState(t, 'ana', 0)).toContain('data-game="trivia"');
  const h = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic');
  expect(townState(h, 'ana', 0)).toContain('data-game="hot-takes"');
  expect(townState(hotTakesRoom('Ana'), 'ana', 0)).toContain('data-game=""');
});

test('the host Trivia reveal states the correct answer in words as well as styling', () => {
  let s = startTrivia(hotTakesRoom('Ana', 'Ben'), HOST, { rounds: 3 });
  s = advanceTrivia(s, HOST);
  const q = s.trivia!.question!;
  s = advanceTrivia(s, HOST);
  s = answerTrivia(s, 'ana', q.answer);
  s = advanceTrivia(s, HOST);
  expect(hostStage(s)).toContain(`Correct answer: <strong>${['A', 'B', 'C', 'D'][q.answer]}. ${q.options[q.answer]}</strong>`);
});

describe('Estimate It screens', () => {
  test('the town offers Start Estimate It and the lobby hosts the setup', () => {
    const town = hostStage(hotTakesRoom('Ana', 'Ben'));
    expect(town).toContain('name="id" value="estimate-it"');
    expect(town).toContain('Start Estimate It');
    let s = startEstimate(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, { rounds: 6 });
    const lobby = hostStage(s);
    expect(lobby).toContain('Estimate It · Round 1 of 6');
    expect(lobby).toContain('name="t" value="configure_game"');
    expect(lobby).toContain('name="id" value="estimate-it"');
    expect(lobby).toContain('<option value="6" selected>6</option>');
    expect(playerStage(s, 'ana')).toContain('Get ready');
    expect(playerStage(s, 'ana')).toContain('Closest guess earns +100');
  });
  test('the question, phone estimate field, reveal and winner render correctly', () => {
    let s = startEstimate(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, { rounds: 3 });
    s = advanceEstimate(s, HOST);
    const q = s.estimate!.question!;
    expect(hostStage(s)).toContain(esc(q.text));
    expect(playerStage(s, 'ana')).toContain('Estimates open in a moment');
    s = advanceEstimate(s, HOST);
    expect(hostStage(s)).toContain('0 of 3 estimated');
    const phone = playerStage(s, 'ana');
    expect(phone).toContain('name="t" value="act"');
    expect(phone).toContain('name="action" value="estimate"');
    expect(phone).toContain('name="value" type="number"');
    s = submitEstimate(s, 'ana', q.answer);
    s = submitEstimate(s, 'ben', q.answer + 4);
    expect(hostStage(s)).toContain('2 of 3 estimated');
    expect(playerStage(s, 'ana')).toContain(`Your estimate is ${q.answer}`);
    s = advanceEstimate(s, HOST);
    const hostReveal = hostStage(s);
    expect(hostReveal).toContain(`Answer: <strong>${q.answer} ${q.unit}</strong>`);
    expect(hostReveal).toContain('Estimate It');
    expect(playerStage(s, 'ana')).toContain('Closest!');
    expect(playerStage(s, 'ana')).toContain('+100');
    expect(playerStage(s, 'carla')).toContain('You did not estimate');
  });
  test('the last Estimate It score names the winner and returns to town', () => {
    let s = startEstimate(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, { rounds: 3 });
    for (let r = 1; r <= 3; r++) {
      s = advanceEstimate(s, HOST);
      const q = s.estimate!.question!;
      s = advanceEstimate(s, HOST);
      s = submitEstimate(s, 'ana', q.answer);
      s = advanceEstimate(s, HOST);
      s = advanceEstimate(s, HOST);
    }
    expect(s.phase).toBe('score');
    expect(hostStage(s)).toContain('Ana wins with 300!');
    expect(hostStage(s)).toContain('Back to town');
    expect(playerStage(s, 'ben')).toContain('Ana wins with 300!');
  });
});

describe('scoreboard', () => {
  test('a watching player is listed last and takes no rank', () => {
    const state = hotTakesRoom('Ana', 'Ben');
    state.players.ana!.score = 10;
    state.players.ben!.watching = true;
    const html = scoreboard(state);
    expect(html).toContain('<span class="rank">1.</span> Ana');
    expect(html).toContain('<span class="rank">&ndash;</span> Ben');
    expect(html.indexOf('Ana')).toBeLessThan(html.indexOf('Ben'));
  });
});

test('a seat mascot draws the player\u2019s own toast and hat, placed on the head', () => {
  const jam = seatMascot('oven', 'toast-jam');
  expect(jam).toContain('/art/toast-jam-body.webp');
  expect(jam).not.toContain('seat-hat');
  const own = seatMascot('oven', 'toast-headphones.chef');
  expect(own).toContain('/art/toast-headphones-body.webp');
  expect(own).toMatch(/seat-hat seat-hat-chef" src="\/art\/hat-chef.webp" alt="" style="width:[\d.]+px;left:-?[\d.]+px;bottom:-?[\d.]+px"/);
  expect(seatMascot('christmas', 'toast-sporty')).toContain('seat-hat-santa');
  expect(seatMascot('christmas', 'toast-jam')).not.toContain('seat-hat');
  expect(seatMascot('christmas', 'toast-butter.witch')).toContain('seat-hat-witch');
});

test('a phone that owes an answer says so until it has sent it', () => {
  let s = startHotTakes(hotTakesRoom('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
  expect(playerStage(s, 'ana')).not.toContain('data-owes');
  s = advanceHotTakes(advanceHotTakes(s, HOST), HOST);
  expect(playerStage(s, 'ana')).toContain('data-owes');
  expect(hostStage(s)).not.toContain('data-owes');
  s = voteHotTakes(s, 'ana', 'agree'); // vote and guess
  expect(playerStage(s, 'ana')).not.toContain('data-owes');
  expect(playerStage(s, 'ben')).toContain('data-owes');
});
