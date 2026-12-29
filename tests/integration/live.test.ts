// Integration tests against a real `wrangler dev`: the real Worker, the real Durable Object, real
// WebSockets, real timers. No browser, so it runs in seconds and fails with a message, not a
// timeout. Starts its own server on port 8797 unless TOAST_URL points at one.
//
//   bun run test:integration

import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { BASE, Client, newRoom, startServer, stopServer } from '../support/client.ts';

beforeAll(startServer, 100_000);
afterAll(stopServer);

describe('the live Worker', () => {
  test('mints a room, says it exists, and draws its QR', async () => {
    const { code, hostKey } = await newRoom();
    expect(code).toMatch(/^[BCDFGHJKMNPQRSTVWXZ]{4}$/);
    expect(hostKey.length).toBeGreaterThanOrEqual(16);
    expect((await fetch(`${BASE}/api/rooms/${code}`)).status).toBe(204);
    const qr = await fetch(`${BASE}/api/rooms/${code}/join.svg`);
    expect(qr.headers.get('content-type')).toBe('image/svg+xml');
    expect(await qr.text()).toContain('<svg');
  });
  test('a room nobody made is 404 over HTTP and over the socket', async () => {
    expect((await fetch(`${BASE}/api/rooms/ZZZZ`)).status).toBe(404);
    expect((await fetch(`${BASE}/room/ZZZZ/ws?surface=play`, { headers: { Upgrade: 'websocket' } })).status).toBe(404);
  });
  test('the static pages are served with the cache headers the town relies on', async () => {
    const art = await fetch(`${BASE}/art/oven.webp`);
    expect(art.status).toBe(200);
    expect(art.headers.get('cache-control') ?? '').toContain('max-age');
    for (const page of ['/host.html', '/play.html', '/town/town.js', '/town/arena.js', '/town/town-scene.html']) {
      expect((await fetch(`${BASE}${page}`)).status).toBe(200);
    }
    for (const asset of ['/fonts/redaction-400.woff2', '/fonts/redaction-70-400.woff2', '/vendor/htmx.min.js', '/vendor/htmx-ws.js', '/vendor/grain/styles/variables.css']) {
      expect((await fetch(`${BASE}${asset}`)).status).toBe(200);
    }
  });
});

describe('a phone knows when the host screen is gone', () => {
  const visible = (frame: string | undefined) => !!frame && frame.includes('id="host-away"') && !/id="host-away"[^>]*hidden/.test(frame);
  test('it is told when the host drops, and told again when the host is back', async () => {
    const { code, hostKey } = await newRoom();
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    await host.waitFor('id="stage"');
    const phone = await Client.open(code, 'play');
    phone.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana-away' });
    await phone.waitFor('Ana');
    host.close();
    await phone.waitFor('id="host-away"');
    expect(visible(phone.last('id="host-away"'))).toBe(true);
    const back = await Client.open(code, 'host');
    back.send({ t: 'claim_host', key: hostKey });
    for (let i = 0; i < 80 && visible(phone.last('id="host-away"')); i++) await new Promise((r) => setTimeout(r, 25));
    expect(visible(phone.last('id="host-away"'))).toBe(false);
    for (const c of [phone, back]) c.close();
  });
  test('a phone that joins while the host is away is told at once', async () => {
    const { code, hostKey } = await newRoom();
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    await host.waitFor('id="stage"');
    host.close();
    await new Promise((r) => setTimeout(r, 300));
    const late = await Client.open(code, 'play');
    await late.waitFor('id="host-away"');
    expect(visible(late.last('id="host-away"'))).toBe(true);
    late.close();
  });
});

describe('the host vote over real sockets', () => {
  test('when the host stays away the phones vote, and the winner gets a key that works', async () => {
    const { code, hostKey } = await newRoom();
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    await host.waitFor('id="stage"');
    const a = await Client.open(code, 'play');
    a.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana-vote' });
    await a.waitFor('Ana');
    const b = await Client.open(code, 'play');
    b.send({ t: 'join', name: 'Bo', avatar: '', pid: 'bo-vote' });
    await b.waitFor('Bo');
    host.close();
    await a.waitFor('id="host-vote" hx-swap-oob="true" role="dialog"');
    a.send({ t: 'vote_host', candidate: 'bo-vote' });
    b.send({ t: 'vote_host', candidate: 'bo-vote' });
    await b.waitFor('id="host-promo"');
    const promo = b.last('id="host-promo"') ?? '';
    const key = /data-key="([^"]+)"/.exec(promo)?.[1] ?? '';
    expect(key).not.toBe(hostKey);
    expect(key.length).toBeGreaterThanOrEqual(16);
    // The old key is dead and the new one is the host.
    const old = await Client.open(code, 'host');
    old.send({ t: 'claim_host', key: hostKey });
    await old.waitFor('role="alert"');
    const fresh = await Client.open(code, 'host');
    fresh.send({ t: 'claim_host', key });
    await fresh.waitFor('id="stage"');
    for (const c of [a, b, old, fresh]) c.close();
  }, 20_000);
  test('the vote closes when the host comes back in time', async () => {
    const { code, hostKey } = await newRoom();
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    await host.waitFor('id="stage"');
    const a = await Client.open(code, 'play');
    a.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana-back' });
    await a.waitFor('Ana');
    host.close();
    await a.waitFor('id="host-vote" hx-swap-oob="true" role="dialog"');
    const back = await Client.open(code, 'host');
    back.send({ t: 'claim_host', key: hostKey });
    for (let i = 0; i < 80 && !/id="host-vote" hx-swap-oob="true" hidden/.test(a.last('id="host-vote"') ?? ''); i++) await new Promise((r) => setTimeout(r, 25));
    expect(a.last('id="host-vote"') ?? '').toMatch(/id="host-vote" hx-swap-oob="true" hidden/);
    for (const c of [a, back]) c.close();
  }, 20_000);
});

describe('a room over real sockets', () => {
  test('the host view is held back until the host key is proven', async () => {
    const { code, hostKey } = await newRoom();
    const stranger = await Client.open(code, 'host');
    stranger.send({ t: 'claim_host', key: 'wrong-key-0123456789' });
    await new Promise((r) => setTimeout(r, 300));
    expect(stranger.frames.join('')).not.toContain('Walk the town');
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    await host.waitFor('Walk the town');
    stranger.close(); host.close();
  });

  test('two phones walk into the Library circle, the vote clock runs out and Trivia starts in the library', async () => {
    const { code, hostKey } = await newRoom();
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    const ana = await Client.open(code, 'play');
    const ben = await Client.open(code, 'play');
    ana.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana' });
    ben.send({ t: 'join', name: 'Ben', avatar: '', pid: 'ben' });
    await host.waitFor('2 in town');
    host.send({ t: 'town_open', seconds: 15 });
    await ana.waitFor('town-state');
    ana.send({ t: 'jump', game: 'trivia' });
    ben.send({ t: 'jump', game: 'trivia' });
    // Wait for both jumps to reach the room before the host skips the vote; different sockets
    // have no shared ordering, and skipping early would close the vote with nobody in a circle.
    await host.waitFor('data-lead="trivia"');
    await host.waitFor('data-lead-count="2"');
    host.send({ t: 'town_skip' });
    const lobby = await host.waitFor('Lobby');
    expect(lobby).toContain('Start round 1');
    expect(lobby).toContain('data-room-id="library"');
    await ana.waitFor('Get ready');
    await ana.waitFor('data-room="library"');
    host.close(); ana.close(); ben.close();
  });

  test('a refreshed phone replaces its old socket and keeps its seat', async () => {
    const { code } = await newRoom();
    const first = await Client.open(code, 'play');
    first.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana', seat: 'ana-seat' });
    await first.waitFor('You are in as Ana');
    const second = await Client.open(code, 'play');
    second.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana', seat: 'ana-seat' });
    await second.waitFor('You are in as Ana');
    const end = Date.now() + 3000;
    while (!first.closed && Date.now() < end) await new Promise((r) => setTimeout(r, 25));
    expect(first.closed?.code).toBe(4001);
    second.close();
  });

  test('a burst of steps costs the room a handful of small updates, not one per step', async () => {
    const { code, hostKey } = await newRoom();
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    const ana = await Client.open(code, 'play');
    ana.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana' });
    await host.waitFor('Ana');
    await new Promise((r) => setTimeout(r, 300));
    const before = host.frames.length;
    const bytesBefore = host.bytes;
    let x = 1100;
    for (let i = 0; i < 60; i++) { x += 3; ana.send({ t: 'move', x, y: 1080 }); await new Promise((r) => setTimeout(r, 10)); }
    await new Promise((r) => setTimeout(r, 400));
    const frames = host.frames.length - before;
    expect(frames).toBeGreaterThan(0);
    expect(frames).toBeLessThan(14);
    expect(host.bytes - bytesBefore).toBeLessThan(40_000);
    host.close(); ana.close();
  });

  test('garbage over the socket gets an error fragment and the room carries on', async () => {
    const { code } = await newRoom();
    const c = await Client.open(code, 'play');
    c.raw('{{{{');
    await c.waitFor('That did not work');
    c.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana' });
    await c.waitFor('You are in as Ana');
    c.close();
  });
  test('a seat cannot be taken by someone who only knows the player id', async () => {
    const { code } = await newRoom();
    const owner = await Client.open(code, 'play');
    owner.send({ t: 'join', name: 'Ana', avatar: 'toast-jam', pid: 'ana-id', seat: 'ana-secret' });
    await new Promise((r) => setTimeout(r, 300));
    const thief = await Client.open(code, 'play');
    thief.send({ t: 'join', name: 'Ana', avatar: 'toast-jam', pid: 'ana-id', seat: 'guess' });
    for (let i = 0; i < 80 && !thief.last('toast-error')?.includes('belongs to someone else'); i++) await new Promise((r) => setTimeout(r, 25));
    expect(thief.last('toast-error') ?? '').toContain('belongs to someone else');
    // The owner's socket was not replaced, so it can still act.
    owner.send({ t: 'move', x: 600, y: 600 });
    await new Promise((r) => setTimeout(r, 300));
    expect(owner.closed).toBeNull();
  }, 20_000);
});

describe('a Trivia round over real sockets', () => {
  test('two phones answer and the host reveals the right option', async () => {
    const { code, hostKey } = await newRoom();
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    await host.waitFor('id="stage"');
    const a = await Client.open(code, 'play');
    a.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana-trivia' });
    await a.waitFor('Ana');
    const b = await Client.open(code, 'play');
    b.send({ t: 'join', name: 'Ben', avatar: '', pid: 'ben-trivia' });
    await b.waitFor('Ben');
    await host.waitFor('2 in town');
    host.send({ t: 'start_game', id: 'trivia', game: 0 });
    await host.waitFor('Start round 1');
    host.send({ t: 'configure_game', id: 'trivia', rounds: 3 });
    await host.waitFor('<option value="3" selected>');
    const advance = /name="phase" value="(\w+)"><input type="hidden" name="round" value="(\d+)"><input type="hidden" name="game" value="(\d+)"/;
    const click = async (expect: string) => {
      const m = advance.exec(host.stage);
      if (!m) throw new Error('no advance form in the host stage');
      host.send({ t: 'advance', phase: m[1], round: Number(m[2]), game: Number(m[3]) });
      await host.waitFor(expect);
    };
    await click('Open answers');
    await click('Reveal answer');
    await a.waitFor('name="action" value="answer"');
    const serial = Number(advance.exec(host.stage)![3]);
    a.send({ t: 'act', action: 'answer', choice: 0, round: 1, game: serial });
    b.send({ t: 'act', action: 'answer', choice: 1, round: 1, game: serial });
    await host.waitFor('Show scores'); // the last answer reveals by itself
    await host.waitFor('class="correct"');
    await a.waitFor('Correct answer:');
    await b.waitFor('Correct answer:');
    for (const c of [a, b, host]) c.close();
  });
});


describe('the module protocol over real sockets', () => {
  test('a pack choice changes the deck, the room changes, and a late phone watches', async () => {
    const { code, hostKey } = await newRoom();
    const host = await Client.open(code, 'host');
    host.send({ t: 'claim_host', key: hostKey });
    await host.waitFor('Walk the town');
    const a = await Client.open(code, 'play');
    a.send({ t: 'join', name: 'Ana', avatar: '', pid: 'ana-mod' });
    await a.waitFor('Ana');
    const b = await Client.open(code, 'play');
    b.send({ t: 'join', name: 'Ben', avatar: '', pid: 'ben-mod' });
    await b.waitFor('Ben');
    host.send({ t: 'start_game', id: 'estimate-it', game: 0 });
    await host.waitFor('Start round 1');
    host.send({ t: 'configure_game', id: 'estimate-it', rounds: 3, pack: 'spicy' });
    await host.waitFor('<option value="spicy" selected>');
    await host.waitFor('data-room-id="windmill"');
    const adv = /name="phase" value="(\w+)"><input type="hidden" name="round" value="(\d+)"><input type="hidden" name="game" value="(\d+)"/.exec(host.stage)!;
    host.send({ t: 'advance', phase: adv[1], round: Number(adv[2]), game: Number(adv[3]) });
    await host.waitFor('Open estimates');
    const late = await Client.open(code, 'play');
    late.send({ t: 'join', name: 'Cy', avatar: '', pid: 'cy-mod' });
    await late.waitFor('You are watching');
    late.send({ t: 'set_watching', on: false });
    await late.waitFor('Estimates open in a moment');
    for (const c of [a, b, late]) c.close();
    host.close();
  });
});

describe('a hostile client over real sockets', () => {
  test('a stranger who joins a host-less room cannot vote themself into the host seat', async () => {
    const { code } = await newRoom();
    const mallory = await Client.open(code, 'play');
    mallory.send({ t: 'join', name: 'Mallory', avatar: '', pid: 'mal' });
    await mallory.waitFor('You are in as Mallory');
    await new Promise((r) => setTimeout(r, 3500)); // longer than the 1.2 s grace and the host vote opening
    mallory.send({ t: 'vote_host', candidate: 'mal' });
    await new Promise((r) => setTimeout(r, 600));
    expect(mallory.last('host-promo')).toBeUndefined();
    mallory.close();
  }, 20_000);

  test('a flood of messages gets the socket closed instead of fanned out to everyone', async () => {
    const { code } = await newRoom();
    const watcher = await Client.open(code, 'counter');
    const flooder = await Client.open(code, 'counter');
    for (let i = 0; i < 3000; i++) { try { flooder.send({ t: 'bump' }); } catch { break; } }
    for (let i = 0; i < 80 && !flooder.closed; i++) await new Promise((r) => setTimeout(r, 50));
    expect(flooder.closed?.code).toBe(1008);
    expect(watcher.frameCount).toBeLessThan(200);
    watcher.close();
  }, 20_000);

  test('an oversized frame closes the socket and is never parsed', async () => {
    const { code } = await newRoom();
    const c = await Client.open(code, 'play');
    c.raw(JSON.stringify({ t: 'join', name: 'x'.repeat(900_000), avatar: '', pid: 'big' }));
    for (let i = 0; i < 60 && !c.closed; i++) await new Promise((r) => setTimeout(r, 50));
    expect(c.closed?.code).toBe(1009);
  }, 20_000);
});
