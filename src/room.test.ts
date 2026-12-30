// Integration tests for the Worker and the room's Durable Object, run in process. The Cloudflare
// runtime is replaced by a small fake (storage, sockets, alarms), so the real message parsing,
// host-key proof, socket replacement, throttled saves and vote clock all run, in milliseconds.
// The real network path is covered by tests/integration/live.test.ts.

import { beforeEach, describe, expect, mock, test } from 'bun:test';

class FakeSocket {
  sent: string[] = [];
  closed: [number, string] | null = null;
  private att: unknown = null;
  tags: string[] = [];
  send(m: string) {
    if (this.closed) throw new Error('socket is closed');
    this.sent.push(m);
  }
  close(code: number, reason: string) {
    this.closed = [code, reason];
  }
  serializeAttachment(a: unknown) {
    this.att = structuredClone(a);
  }
  deserializeAttachment() {
    return this.att;
  }
  /** The last thing this socket was sent that contains the text. */
  last(text: string): string | undefined {
    return [...this.sent].reverse().find((m) => m.includes(text));
  }
}

let lastPair: { 0: FakeSocket; 1: FakeSocket } | null = null;
(globalThis as Record<string, unknown>).WebSocketPair = class {
  0 = new FakeSocket();
  1 = new FakeSocket();
  constructor() {
    lastPair = this as unknown as { 0: FakeSocket; 1: FakeSocket };
  }
};

mock.module('cloudflare:workers', () => ({
  DurableObject: class {
    constructor(readonly ctx: unknown, readonly env: unknown) {}
  },
}));

const { RoomDO } = await import('./room.ts');
const { defaultThemeForDate } = await import('./room-state.ts');
const worker = (await import('./worker.ts')).default;

const HOST_KEY = 'host-key-0123456789abcdef';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function makeCtx() {
  const store = new Map<string, unknown>();
  const sockets: FakeSocket[] = [];
  const ctx = {
    storage: {
      puts: 0,
      alarm: null as number | null,
      async get<T>(k: string) { const v = store.get(k); return v === undefined ? undefined : structuredClone(v) as T; },
      async put(k: string, v: unknown) { this.puts++; store.set(k, structuredClone(v)); },
      async setAlarm(t: number) { this.alarm = t; },
      async deleteAlarm() { this.alarm = null; },
    },
    acceptWebSocket(ws: FakeSocket, tags: string[]) { ws.tags = tags; sockets.push(ws); },
    getWebSockets: () => sockets.filter((s) => !s.closed),
    getTags: (ws: FakeSocket) => ws.tags,
  };
  return { ctx, store };
}

type Room = InstanceType<typeof RoomDO>;
let room: Room;
let env: ReturnType<typeof makeCtx>;

async function connect(surface: 'host' | 'play' | 'counter' = 'play', code = 'ABCD'): Promise<FakeSocket> {
  const res = await room.fetch(new Request(`https://room/room/${code}/ws?surface=${surface}`, { headers: { Upgrade: 'websocket' } }));
  expect(res.status).toBe(101);
  return lastPair![1];
}
const say = (ws: FakeSocket, msg: Record<string, unknown>) => room.webSocketMessage(ws as never, JSON.stringify(msg));
const stored = async () => (await env.ctx.storage.get<import('./room-state.ts').RoomState>('state'))!;

async function host(): Promise<FakeSocket> {
  const ws = await connect('host');
  await say(ws, { t: 'claim_host', key: HOST_KEY });
  return ws;
}
async function player(name: string, pid: string): Promise<FakeSocket> {
  const ws = await connect('play');
  await say(ws, { t: 'join', name, avatar: '', pid, seat: pid + '-seat' });
  return ws;
}

beforeEach(async () => {
  env = makeCtx();
  room = new RoomDO(env.ctx as never, {} as never) as Room;
  const res = await room.fetch(new Request('https://room/init/ABCD', { method: 'POST', body: JSON.stringify({ hostKey: HOST_KEY }) }));
  expect(res.status).toBe(204);
});

describe('creating and finding a room', () => {
  test('a second init for the same room is refused', async () => {
    const again = await room.fetch(new Request('https://room/init/ABCD', { method: 'POST', body: JSON.stringify({ hostKey: HOST_KEY }) }));
    expect(again.status).toBe(409);
  });
  test('a host key that is too short or not a string is refused', async () => {
    const fresh = new RoomDO(makeCtx().ctx as never, {} as never);
    for (const body of [{ hostKey: 'short' }, { hostKey: 7 }, {}]) {
      expect((await fresh.fetch(new Request('https://room/init/WXYZ', { method: 'POST', body: JSON.stringify(body) }))).status).toBe(400);
    }
    expect((await fresh.fetch(new Request('https://room/init/WXYZ', { method: 'POST', body: 'not json' }))).status).toBe(400);
  });
  test('status says whether the room exists', async () => {
    expect((await room.fetch(new Request('https://room/status/ABCD'))).status).toBe(204);
    const empty = new RoomDO(makeCtx().ctx as never, {} as never);
    expect((await empty.fetch(new Request('https://room/status/ABCD'))).status).toBe(404);
  });
  test('a plain request to a room is told to use a WebSocket, and a missing room is 404', async () => {
    expect((await room.fetch(new Request('https://room/room/ABCD/ws'))).status).toBe(426);
    const empty = new RoomDO(makeCtx().ctx as never, {} as never);
    expect((await empty.fetch(new Request('https://room/room/ABCD/ws', { headers: { Upgrade: 'websocket' } }))).status).toBe(404);
  });
});

describe('the host screen', () => {
  test('sees nothing until it proves the host key', async () => {
    const ws = await connect('host');
    expect(ws.sent).toEqual([]);
    await say(ws, { t: 'claim_host', key: 'wrong-key-0123456789' });
    expect(ws.sent.join('')).not.toContain('Walk the town');
    await say(ws, { t: 'claim_host', key: HOST_KEY });
    expect(ws.last('Walk the town')).toBeDefined();
  });
  test('a phone cannot claim the host', async () => {
    const ws = await connect('play');
    await say(ws, { t: 'claim_host', key: HOST_KEY });
    expect(ws.last('Only the host screen can claim host')).toBeDefined();
  });
  test('a host action from a screen without the key is refused in plain words', async () => {
    const stranger = await connect('host');
    await say(stranger, { t: 'set_theme', theme: 'christmas' });
    expect(stranger.last('toast-error')).toBeDefined();
    expect((await stored()).theme).toBe(defaultThemeForDate(Date.now()));
  });
  test('the host can choose the new seasonal themes, and a new room starts on the month default', async () => {
    const h = await host();
    const p = await player('Ana', 'ana');
    await say(h, { t: 'set_theme', theme: 'valentines' });
    expect((await stored()).theme).toBe('valentines');
    expect(p.last('data-room-theme="valentines"')).toBeDefined();
    await say(h, { t: 'set_theme', theme: 'easter' });
    expect((await stored()).theme).toBe('easter');
    expect((await stored()).phase).toBe('town');
  });
  test('the host sets the theme and every screen hears it', async () => {
    const h = await host();
    const p = await player('Ana', 'ana');
    await say(h, { t: 'set_theme', theme: 'halloween' });
    expect(p.last('data-room-theme="halloween"')).toBeDefined();
    expect(h.last('data-room-theme="halloween"')).toBeDefined();
  });
});

describe('players', () => {
  test('joining shows the player their seat and the host the new name', async () => {
    const h = await host();
    const p = await player('Ana', 'ana');
    expect(p.last('You are in as Ana')).toBeDefined();
    expect(h.last('Ana')).toBeDefined();
  });
  test('a taken name is refused with words a player can read', async () => {
    await player('Ana', 'ana');
    const b = await connect('play');
    await say(b, { t: 'join', name: 'Ana', avatar: '', pid: 'other' });
    expect(b.last('already here')).toBeDefined();
  });
  test('hostile names are escaped everywhere they are shown', async () => {
    const h = await host();
    await player('<img src=x onerror=1>', 'evil');
    for (const m of h.sent) expect(m).not.toContain('<img src=x');
  });
  test('bad messages get an error and never crash the room', async () => {
    const ws = await connect('play');
    await room.webSocketMessage(ws as never, 'not json');
    // Whatever the parser said, the player gets one kind sentence, not an internal message.
    expect(ws.last('That did not work')).toBeDefined();
    expect(ws.sent.join('')).not.toContain('Message must be JSON');
    await say(ws, { t: 'nonsense' });
    // A burst of bad messages gets one error, not one each, so a noisy client cannot flood itself.
    const before = ws.sent.length;
    for (let i = 0; i < 20; i++) await say(ws, { t: 'act', action: 'vote', choice: 'maybe', round: 1, game: 1 });
    expect(ws.sent.length - before).toBeLessThanOrEqual(1);
    await sleep(450);
    await say(ws, { t: 'nonsense' });
    expect(ws.last('That did not work')).toBeDefined();
    await room.webSocketMessage(ws as never, new TextEncoder().encode(JSON.stringify({ t: 'bump' })).buffer as ArrayBuffer);
  });
  test('rejoining on a new socket replaces the old one', async () => {
    const first = await player('Ana', 'ana');
    const second = await connect('play');
    await say(second, { t: 'join', name: 'Ana', avatar: '', pid: 'ana', seat: 'ana-seat' });
    expect(first.closed?.[0]).toBe(4001);
    // A replaced screen that still sends is answered or ignored, never allowed to act.
    await expect(say(first, { t: 'move', x: 1, y: 1 })).resolves.toBeUndefined();
    expect((await stored()).players.ana!.x).not.toBe(1);
    expect(second.last('You are in as Ana')).toBeDefined();
  });
  test('closing the last socket marks a player offline, but a refresh keeps them online', async () => {
    const a = await player('Ana', 'ana');
    const refreshed = await connect('play');
    await say(refreshed, { t: 'join', name: 'Ana', avatar: '', pid: 'ana', seat: 'ana-seat' });
    await room.webSocketClose(a as never);
    expect((await stored()).players.ana!.online).toBe(true);
    await room.webSocketClose(refreshed as never);
    expect((await stored()).players.ana!.online).toBe(false);
  });
});

describe('screens hear only what changed in their own view', () => {
  test('a far toast moving sends a phone nothing, a near one sends it an update', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    const c = await player('Cy', 'cy');
    // Put Cy on the far side of the map, away from Ana and Ben.
    const farX = 2100, farY = 1400;
    // Reach into the room to place the three toasts, since walking there would take a minute.
    const inner = room as unknown as { state: import('./room-state.ts').RoomState };
    inner.state = { ...inner.state, players: { ...inner.state.players, cy: { ...inner.state.players.cy!, x: farX, y: farY }, ana: { ...inner.state.players.ana!, x: 600, y: 1000 }, ben: { ...inner.state.players.ben!, x: 650, y: 1000 } } };
    await say(a, { t: 'emote', kind: 'wave' });
    await sleep(200);
    const farBefore = c.sent.length;
    const nearBefore = b.sent.length;
    await say(a, { t: 'move', x: 640, y: 1000 });
    await sleep(250);
    expect(b.sent.length).toBeGreaterThan(nearBefore);
    expect(c.sent.length).toBe(farBefore);
    expect(h.sent.length).toBeGreaterThan(0);
  });
});

describe('walking is throttled', () => {
  test('twenty steps in a burst reach the screens in a couple of small updates and one stored copy', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    await sleep(10);
    const putsBefore = env.ctx.storage.puts;
    const sentBefore = h.sent.length;
    let x = (await stored()).players.ana!.x;
    const y = (await stored()).players.ana!.y;
    for (let i = 0; i < 20; i++) { x += 4; await say(a, { t: 'move', x, y }); }
    expect(h.sent.length - sentBefore).toBeLessThanOrEqual(1);
    await sleep(200);
    expect(h.sent.length - sentBefore).toBeLessThanOrEqual(3);
    expect(env.ctx.storage.puts - putsBefore).toBeLessThanOrEqual(1);
    expect(h.last('town-state')).toBeDefined();
    expect(h.sent[h.sent.length - 1]).not.toContain('Walk the town');
  });
  test('a non-finite step is rejected by the parser', async () => {
    const a = await player('Ana', 'ana');
    await say(a, { t: 'move', x: 'far', y: null });
    expect(a.last('That did not work')).toBeDefined();
  });
});

describe('the vote clock', () => {
  test('opening the vote sets an alarm, and the alarm starts the leading game', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    await player('Cy', 'cy');
    await say(h, { t: 'town_open', seconds: 15 });
    expect(env.ctx.storage.alarm).not.toBeNull();
    await say(a, { t: 'jump', game: 'hot-takes' });
    await say(b, { t: 'jump', game: 'hot-takes' });
    await sleep(120);
    expect(h.last('town-state')).toBeDefined();
    await room.alarm();
    const s = await stored();
    expect(s.phase).toBe('lobby');
    expect(s.game).toBe('hot-takes');
    expect(env.ctx.storage.alarm).toBeNull();
  });
  test('an alarm with no vote open does nothing', async () => {
    await room.alarm();
    expect((await stored()).phase).toBe('town');
  });
  test('skipping starts the game at once and clears the alarm', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    await player('Ben', 'ben');
    await player('Cy', 'cy');
    await say(h, { t: 'town_open', seconds: 30 });
    await say(a, { t: 'jump', game: 'hot-takes' });
    await say(h, { t: 'town_skip' });
    expect((await stored()).phase).toBe('lobby');
    expect(env.ctx.storage.alarm).toBeNull();
  });
});

describe('a whole game through the socket', () => {
  test('Hot Takes classic scores the majority, sends everyone back to town and keeps the arena out of the score', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    const c = await player('Cy', 'cy');
    await say(h, { t: 'start_game', id: 'hot-takes', mode: 'classic', game: 0 });
    let s = await stored();
    expect(s.phase).toBe('lobby');
    const serial = s.hotTakes!.serial;
    // What the host's single big button sends: the phase and round it was drawn for.
    const click = async () => {
      const now = await stored();
      await say(h, { t: 'advance', phase: now.phase, round: now.hotTakes!.round, game: now.hotTakes!.serial });
    };
    await click();
    for (let r = 1; r <= 5; r++) {
      s = await stored();
      expect(s.phase).toBe('prompt');
      expect(s.hotTakes!.round).toBe(r);
      await click();
      s = await stored();
      expect(s.phase).toBe('answer');
      await say(a, { t: 'act', action: 'vote', choice: 'agree', round: r, game: serial });
      await say(a, { t: 'act', action: 'guess', choice: 'agree', round: r, game: serial });
      await say(b, { t: 'act', action: 'vote', choice: 'agree', round: r, game: serial });
      await say(b, { t: 'act', action: 'guess', choice: 'agree', round: r, game: serial });
      await say(c, { t: 'act', action: 'vote', choice: 'disagree', round: r, game: serial });
      await say(c, { t: 'act', action: 'guess', choice: 'disagree', round: r, game: serial });
      if (r === 1) {
        // The arena is open under the game: punches fly, and none of it touches the score.
        await say(a, { t: 'arena', x: 500, y: 300, f: 1 });
        await say(b, { t: 'arena', x: 520, y: 300, f: -1 });
        await say(a, { t: 'punch' });
        await say(a, { t: 'use' });
        await sleep(150);
        expect(a.last('arena-state')).toBeDefined();
      }
      s = await stored();
      expect(s.phase).toBe('reveal');
      if (r === 1) {
        expect(s.players.ana!.score).toBe(100);
        expect(s.players.cy!.score).toBe(0);
      }
      await click();
      expect((await stored()).phase).toBe('score');
      await click();
    }
    s = await stored();
    expect(s.phase).toBe('town');
    expect(s.hotTakes).toBeNull();
    expect(s.players.ana!.score).toBe(500);
    expect(s.players.cy!.score).toBe(0);
    expect(a.last('You are in as Ana')).toBeDefined();
  });
  test('a stale vote from an earlier game is refused', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    await player('Ben', 'ben');
    await say(h, { t: 'start_game', id: 'hot-takes', mode: 'classic', game: 0 });
    await say(a, { t: 'act', action: 'vote', choice: 'agree', round: 1, game: 99 });
    expect(a.last('toast-error')).toBeDefined();
  });
});

describe('the board settings', () => {
  test('the host sets mode and rounds in the lobby, a player cannot, and the board shows the choice', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    await player('Ben', 'ben');
    await player('Cy', 'cy');
    await say(h, { t: 'start_game', id: 'hot-takes', mode: 'classic', game: 0 });
    await say(h, { t: 'configure_game', id: 'hot-takes', mode: 'split', rounds: '8' });
    const s = await stored();
    expect(s.hotTakes!.mode).toBe('split');
    expect(s.hotTakes!.totalRounds).toBe(8);
    expect(h.last('<option value="split" selected>')).toBeDefined();
    await say(a, { t: 'configure_game', id: 'hot-takes', rounds: 4 });
    expect((await stored()).hotTakes!.totalRounds).toBe(8);
  });
});

describe('a burst of votes', () => {
  test('is applied at once but fans out to the other screens in one batch', async () => {
    const h = await host();
    const phones: FakeSocket[] = [];
    for (let i = 0; i < 12; i++) phones.push(await player(`P${i}`, `p${i}`));
    await say(h, { t: 'start_game', id: 'hot-takes', mode: 'classic', game: 0 });
    await say(h, { t: 'set_auto_reveal', on: false });
    const click = async () => { const s = await stored(); await say(h, { t: 'advance', phase: s.phase, round: s.hotTakes!.round, game: s.hotTakes!.serial }); };
    await click(); await click();
    const serial = (await stored()).hotTakes!.serial;
    const watcher = h;
    const before = watcher.sent.length;
    for (const [i, p] of phones.entries()) await say(p, { t: 'act', action: 'vote', choice: i % 2 ? 'agree' : 'disagree', round: 1, game: serial });
    for (const p of phones) await say(p, { t: 'act', action: 'guess', choice: 'agree', round: 1, game: serial });
    // Every vote is in the stored room straight away, and each voter already saw their own.
    expect(Object.keys((await stored()).hotTakes!.votes).length).toBe(12);
    expect(phones[3]!.last('You voted')).toBeDefined();
    // The host heard about twelve votes in a handful of updates, not twelve.
    await sleep(250);
    expect(watcher.sent.length - before).toBeLessThanOrEqual(3);
    expect(watcher.last('12 of 12 voted')).toBeDefined();
  });
});

describe('the counter surface', () => {
  test('a bump is counted and broadcast to every counter screen', async () => {
    const one = await connect('counter');
    const two = await connect('counter');
    await say(one, { t: 'bump' });
    expect(one.last('toast-error')).toBeDefined();
    expect((await stored()).counter).toBe(0);
    await say(one, { t: 'join', name: 'Ana', avatar: '', pid: 'ana' });
    await say(one, { t: 'bump' });
    expect((await stored()).counter).toBe(1);
    expect(two.sent.length).toBeGreaterThan(0);
  });
});

describe('the Worker', () => {
  const namespace = () => {
    const rooms = new Map<string, Room>();
    return {
      idFromName: (n: string) => n,
      get: (n: string) => {
        if (!rooms.has(n)) rooms.set(n, new RoomDO(makeCtx().ctx as never, {} as never) as Room);
        return rooms.get(n)!;
      },
    };
  };
  const call = (path: string, init?: RequestInit, assets?: (r: Request) => Response) =>
    worker.fetch(new Request(`https://toast.test${path}`, init), { ROOMS: namespace(), ASSETS: { fetch: async (r: Request) => (assets ? assets(r) : new Response('asset', { status: 200 })) } } as never);

  test('POST /api/rooms mints a four-letter code and a host key', async () => {
    const res = await call('/api/rooms', { method: 'POST' });
    const body = await res.json() as { code: string; hostKey: string };
    expect(body.code).toMatch(/^[A-Z]{4}$/);
    expect(body.hostKey.length).toBeGreaterThanOrEqual(16);
  });
  test('GET /api/rooms/CODE is 404 for a room nobody made', async () => {
    const res = await call('/api/rooms/ZZZZ');
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
  test('the join QR is an SVG that points at the phone page', async () => {
    const res = await call('/api/rooms/ABCD/join.svg');
    expect(res.headers.get('content-type')).toBe('image/svg+xml');
    expect(await res.text()).toContain('<svg');
  });
  test('everything else is a static asset', async () => {
    expect(await (await call('/host.html')).text()).toBe('asset');
    expect((await call('/room/abc/ws')).status).toBe(200);
  });
});

describe('the host vote is durable and clears cleanly', () => {
  test('the host grace window uses a storage alarm, opens the vote, and closes on return', async () => {
    (room as unknown as { env: Record<string, string> }).env.HOST_GRACE_MS = '20';
    const h = await host();
    const a = await player('Ana', 'ana');
    // With no election the full screen carries only the hidden clearing fragment.
    expect(a.last('id="host-vote"')).toContain('hidden');
    h.close(1000, 'bye');
    await room.webSocketClose(h as never);
    let s = await stored();
    expect(s.electionDueAt).not.toBeNull();
    expect(env.ctx.storage.alarm).toBe(s.electionDueAt);
    expect(a.last('id="host-vote"')).toContain('hidden');
    await sleep(30);
    await room.alarm();
    s = await stored();
    expect(s.election).toEqual({ since: expect.any(Number), votes: {}, endsAt: expect.any(Number) });
    expect(a.last('id="host-vote"')).toBeDefined();
    const back = await host();
    s = await stored();
    expect(s.election).toBeNull();
    expect(s.electionDueAt).toBeNull();
    expect(env.ctx.storage.alarm).toBeNull();
    expect(a.last('id="host-vote"')).toContain('hidden');
    expect(back.last('Walk the town')).toBeDefined();
  });
  test('a winner gets the key, the room keeps the host-away banner, and a fresh grace window starts', async () => {
    (room as unknown as { env: Record<string, string> }).env.HOST_GRACE_MS = '10';
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    const c = await player('Cy', 'cy');
    h.close(1000, 'bye');
    await room.webSocketClose(h as never);
    await sleep(20);
    await room.alarm();
    await say(a, { t: 'vote_host', candidate: 'ben' });
    await say(b, { t: 'vote_host', candidate: 'ben' });
    const s = await stored();
    expect(s.election).toBeNull();
    expect(s.electionDueAt).not.toBeNull();
    expect(env.ctx.storage.alarm).toBe(s.electionDueAt);
    expect(b.last('id="host-promo"')).toBeDefined();
    expect(c.last('The host screen is offline')).toBeDefined();
    expect(c.last('id="host-away"')).not.toMatch(/id="host-away"[^>]*hidden/);
  });
  test('a disconnect that completes a host vote handover does it without waiting for another vote', async () => {
    (room as unknown as { env: Record<string, string> }).env.HOST_GRACE_MS = '10';
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    const c = await player('Cy', 'cy');
    const d = await player('Dee', 'dee');
    h.close(1000, 'bye');
    await room.webSocketClose(h as never);
    await sleep(20);
    await room.alarm();
    await say(a, { t: 'vote_host', candidate: 'ben' });
    await say(c, { t: 'vote_host', candidate: 'ben' });
    expect((await stored()).election).not.toBeNull();
    d.close(1000, 'bye');
    await room.webSocketClose(d as never);
    const s = await stored();
    expect(s.election).toBeNull();
    expect(s.hostId).toBe('ben');
    expect(b.last('id="host-promo"')).toBeDefined();
  });
});

describe('a host removes a disconnected seat over the socket', () => {
  test('only the host can do it and the name is free again', async () => {
    const h = await host();
    const b = await player('Ben', 'ben');
    b.close(1000, 'bye');
    await room.webSocketClose(b as never);
    expect((await stored()).players.ben!.online).toBe(false);
    await say(h, { t: 'kick', id: 'ben' });
    expect((await stored()).players.ben).toBeUndefined();
    await say(h, { t: 'kick', id: 'nobody' });
    expect(h.last('not in the room')).toBeDefined();
  });
});

describe('a Trivia game through the socket', () => {
  test('the host starts and configures it, phones answer, and the room scores one round', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    await say(h, { t: 'start_game', id: 'trivia', game: 0 });
    let s = await stored();
    expect(s.phase).toBe('lobby');
    expect(s.game).toBe('trivia');
    expect(s.hotTakes).toBeNull();
    await say(h, { t: 'configure_game', id: 'trivia', rounds: 3 });
    expect((await stored()).trivia!.totalRounds).toBe(3);
    await say(a, { t: 'configure_game', id: 'trivia', rounds: 5 });
    expect((await stored()).trivia!.totalRounds).toBe(3);
    expect(a.last('Only the host')).toBeDefined();
    const click = async () => {
      const now = await stored();
      await say(h, { t: 'advance', phase: now.phase, round: now.trivia!.round, game: now.trivia!.serial });
    };
    await say(h, { t: 'set_auto_reveal', on: false });
    await click();
    s = await stored();
    expect(s.phase).toBe('prompt');
    const q = s.trivia!.question!;
    await click();
    expect((await stored()).phase).toBe('answer');
    const serial = (await stored()).trivia!.serial;
    await say(a, { t: 'act', action: 'answer', choice: q.answer, round: 1, game: serial });
    await say(b, { t: 'act', action: 'answer', choice: (q.answer + 1) % 4, round: 1, game: serial });
    await sleep(250);
    expect(a.last('You picked')).toBeDefined();
    expect(h.last('2 of 2 answered')).toBeDefined();
    await say(a, { t: 'act', action: 'answer', choice: q.answer, round: 2, game: serial });
    expect(a.last('earlier question')).toBeDefined();
    await click();
    s = await stored();
    expect(s.phase).toBe('reveal');
    expect(s.players.ana!.score).toBeGreaterThan(100); // right, and quick enough for a speed bonus;
    expect(s.players.ben!.score).toBe(0);
    expect(a.last('You got it!')).toBeDefined();
  });
});

describe('a phase timer advances the game without the host', () => {
  test('the alarm moves the room from prompt to answer and the host can switch it off', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    await player('Ben', 'ben');
    await player('Cy', 'cy');
    await say(h, { t: 'start_game', id: 'hot-takes', mode: 'classic', game: 0 });
    let s = await stored();
    await say(h, { t: 'advance', phase: s.phase, round: 1, game: s.hotTakes!.serial });
    s = await stored();
    expect(s.phase).toBe('prompt');
    expect(s.phaseEndsAt).not.toBeNull();
    expect(env.ctx.storage.alarm).toBe(s.phaseEndsAt);
    // Move the deadline into the past and let the alarm wake the room.
    const inner = room as unknown as { state: import('./room-state.ts').RoomState };
    inner.state = { ...inner.state!, phaseEndsAt: Date.now() - 1 };
    await room.alarm();
    s = await stored();
    expect(s.phase).toBe('answer');
    expect(s.phaseEndsAt).not.toBeNull();
    expect(a.last('Agree')).toBeDefined();
    await say(h, { t: 'set_auto', on: false });
    s = await stored();
    expect(s.autoAdvance).toBe(false);
    expect(s.phaseEndsAt).toBeNull();
    expect(env.ctx.storage.alarm).toBeNull();
  });
});

describe('auto reveal over the socket', () => {
  test('the last Trivia answer reveals and pushes the result to every phone', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    await say(h, { t: 'start_game', id: 'trivia', game: 0 });
    await say(h, { t: 'set_auto_reveal', on: true });
    const click = async () => {
      const now = await stored();
      await say(h, { t: 'advance', phase: now.phase, round: now.trivia!.round, game: now.trivia!.serial });
    };
    await click();
    await click();
    const serial = (await stored()).trivia!.serial;
    await say(a, { t: 'act', action: 'answer', choice: 0, round: 1, game: serial });
    expect((await stored()).phase).toBe('answer');
    await say(b, { t: 'act', action: 'answer', choice: 1, round: 1, game: serial });
    expect((await stored()).phase).toBe('reveal');
    await sleep(50);
    expect(a.last('Correct answer:')).toBeDefined();
    expect(b.last('Correct answer:')).toBeDefined();
    expect(h.last('class="correct"')).toBeDefined();
  });
});

describe('audit fixes in the room', () => {
  test('a disconnect in a small room updates other phones and can trigger auto reveal', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    const c = await player('Cy', 'cy');
    await say(h, { t: 'start_game', id: 'hot-takes', mode: 'classic', game: 0 });
    let s = await stored();
    const serial = s.hotTakes!.serial;
    await say(h, { t: 'advance', phase: s.phase, round: 1, game: serial });
    await say(h, { t: 'advance', phase: 'prompt', round: 1, game: serial });
    c.close(1000, 'bye');
    await room.webSocketClose(c as never);
    await say(h, { t: 'set_auto_reveal', on: true });
    await say(a, { t: 'act', action: 'vote', choice: 'agree', round: 1, game: serial });
    await say(a, { t: 'act', action: 'guess', choice: 'agree', round: 1, game: serial });
    expect((await stored()).phase).toBe('answer');
    const before = a.sent.length;
    b.close(1000, 'bye');
    await room.webSocketClose(b as never);
    s = await stored();
    expect(s.phase).toBe('reveal');
    expect(a.sent.length).toBeGreaterThan(before);
    expect(a.last('Agree')).toBeDefined();
  });
  test('an election expires and re-arms, and a fresh room instance clears the stale dialog', async () => {
    (room as unknown as { env: Record<string, string> }).env.HOST_GRACE_MS = '20';
    const h = await host();
    const a = await player('Ana', 'ana');
    h.close(1000, 'bye');
    await room.webSocketClose(h as never);
    await sleep(30);
    await room.alarm();
    let s = await stored();
    expect(s.election).not.toBeNull();
    expect(s.election?.endsAt).toEqual(expect.any(Number));
    const inner = room as unknown as { state: import('./room-state.ts').RoomState };
    inner.state = { ...inner.state!, election: { ...inner.state!.election!, endsAt: Date.now() - 1 } };
    await room.alarm();
    s = await stored();
    expect(s.election).toBeNull();
    expect(s.electionDueAt).not.toBeNull();
    expect(env.ctx.storage.alarm).toBe(s.electionDueAt);
    expect(a.last('id="host-vote"')).toContain('hidden');
    // Re-open an election, then simulate a hibernated room instance reclaiming the host.
    inner.state = { ...inner.state!, electionDueAt: Date.now() - 1 };
    await room.alarm();
    expect((await stored()).election).not.toBeNull();
    const fresh = new RoomDO(env.ctx as never, (room as unknown as { env: unknown }).env) as Room;
    const res = await fresh.fetch(new Request('https://room/room/ABCD/ws?surface=host', { headers: { Upgrade: 'websocket' } }));
    expect(res.status).toBe(101);
    const h2 = lastPair![1];
    await fresh.webSocketMessage(h2 as never, JSON.stringify({ t: 'claim_host', key: HOST_KEY }));
    expect((await stored()).election).toBeNull();
    expect(a.last('id="host-vote"')).toContain('hidden');
  });
});

describe('an Estimate It game through the socket', () => {
  test('the host starts it, phones submit numbers, and the reveal ranks them', async () => {
    const h = await host();
    const a = await player('Ana', 'ana');
    const b = await player('Ben', 'ben');
    await say(h, { t: 'start_game', id: 'estimate-it', game: 0 });
    let s = await stored();
    expect(s.game).toBe('estimate-it');
    expect(s.phase).toBe('lobby');
    await say(h, { t: 'configure_game', id: 'estimate-it', rounds: 3 });
    expect((await stored()).estimate!.totalRounds).toBe(3);
    await say(a, { t: 'configure_game', id: 'estimate-it', rounds: 5 });
    expect(a.last('Only the host')).toBeDefined();
    const click = async () => {
      const now = await stored();
      await say(h, { t: 'advance', phase: now.phase, round: now.estimate!.round, game: now.estimate!.serial });
    };
    await say(h, { t: 'set_auto_reveal', on: false });
    await click();
    s = await stored();
    const q = s.estimate!.question!;
    await click();
    const serial = (await stored()).estimate!.serial;
    await say(a, { t: 'act', action: 'estimate', value: String(q.answer), round: 1, game: serial });
    await say(b, { t: 'act', action: 'estimate', value: q.answer + 3, round: 1, game: serial });
    await sleep(250);
    expect(a.last('Your estimate is')).toBeDefined();
    expect(h.last('2 of 2 estimated')).toBeDefined();
    await click();
    s = await stored();
    expect(s.phase).toBe('reveal');
    expect(s.players.ana!.score).toBe(100);
    expect(s.players.ben!.score).toBe(70);
    expect(a.last('Closest!')).toBeDefined();
  });
});

describe('a burst after a network stall', () => {
  // A stalled phone's queued steps arrive in one go; wrangler dev closed it from about 6 s of walking.
  const burst = async (ws: FakeSocket) => { for (let i = 0; i < 90; i++) await say(ws, { t: 'move', x: 1000 + i, y: 900 }); };

  test('a seated phone is closed with a code it retries, and can walk again once back', async () => {
    const first = await player('Ana', 'ana');
    await burst(first);
    expect(first.closed).toEqual([1013, 'Too many messages']);
    await room.webSocketClose(first as never);
    const back = await player('Ana', 'ana');
    await say(back, { t: 'move', x: 1200, y: 900 });
    expect(back.closed).toBeNull();
    expect((await stored()).players.ana!.online).toBe(true);
  });

  test('cut off again straight away it stays off, and a socket with no seat gets no retry', async () => {
    await burst(await player('Ana', 'ana'));
    const again = await player('Ana', 'ana');
    await burst(again);
    expect(again.closed?.[0]).toBe(1008);
    const stranger = await connect('play');
    await burst(stranger);
    expect(stranger.closed?.[0]).toBe(1008);
  });
});
