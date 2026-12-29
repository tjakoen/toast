// The Worker: static assets for every page, a room-code mint, and the WebSocket door to each
// room's Durable Object. Nothing else runs here.

import { makeRoomCode } from './room-state.ts';
import qrcode from 'qrcode-generator';
import { ROOM_CREATE_LIMIT, ROOM_CREATE_WINDOW_MS, secureRandom, windowLimiter } from './limits.ts';
import type { Env } from './room.ts';

export { RoomDO } from './room.ts';

const ROOM_PATH = /^\/room\/([A-Z]{4})\/ws$/;
const ROOM_API_PATH = /^\/api\/rooms\/([A-Z]{4})$/;
const ROOM_QR_PATH = /^\/api\/rooms\/([A-Z]{4})\/join\.svg$/;

const createAllowed = windowLimiter(ROOM_CREATE_LIMIT, ROOM_CREATE_WINDOW_MS);
const statusAllowed = windowLimiter(60, 60_000);
/** Cloudflare always sets cf-connecting-ip. Local dev and the test suites send none or a loopback address, and they create rooms in bulk, so they pass. */
function allowed(limiter: (key: string, now: number) => boolean, req: Request): boolean {
  const ip = req.headers.get('cf-connecting-ip');
  const loopback = ip === null || ip === '127.0.0.1' || ip === '::1';
  return loopback || limiter(ip, Date.now());
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === 'POST' && url.pathname === '/api/rooms') {
      if (!allowed(createAllowed, req)) {
        return Response.json({ error: 'Too many rooms from this connection. Wait a minute.' }, { status: 429, headers: { 'retry-after': '60' } });
      }
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = makeRoomCode(secureRandom);
        const hostKey = crypto.randomUUID();
        const room = env.ROOMS.get(env.ROOMS.idFromName(code));
        const res = await room.fetch(new Request(`https://room/init/${code}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ hostKey }),
        }));
        if (res.ok) return Response.json({ code, hostKey });
      }
      return Response.json({ error: 'Could not create a room. Try again.' }, { status: 503 });
    }

    if (req.method === 'GET') {
      const qrPath = url.pathname.match(ROOM_QR_PATH);
      if (qrPath) {
        const joinUrl = new URL('/play', url.origin);
        joinUrl.searchParams.set('code', qrPath[1]!);
        const qr = qrcode(0, 'M');
        qr.addData(joinUrl.href);
        qr.make();
        return new Response(qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true }), {
          headers: { 'content-type': 'image/svg+xml', 'x-content-type-options': 'nosniff' },
        });
      }
      const m = url.pathname.match(ROOM_API_PATH);
      if (m) {
        if (!allowed(statusAllowed, req)) return new Response(null, { status: 429, headers: { 'retry-after': '60' } });
        const room = env.ROOMS.get(env.ROOMS.idFromName(m[1]!));
        const res = await room.fetch(new Request(`https://room/status/${m[1]}`, { method: 'GET' }));
        return new Response(null, {
          status: res.status === 204 ? 204 : 404,
          headers: { 'cache-control': 'no-store' },
        });
      }
    }

    const m = url.pathname.match(ROOM_PATH);
    if (m) {
      const room = env.ROOMS.get(env.ROOMS.idFromName(m[1]!));
      return room.fetch(req);
    }

    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
