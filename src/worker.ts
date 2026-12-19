// The Worker: static assets for every page, a room-code mint, and the WebSocket door to each
// room's Durable Object. Nothing else runs here.

import { makeRoomCode } from './room-state.ts';
import qrcode from 'qrcode-generator';
import type { Env } from './room.ts';

export { RoomDO } from './room.ts';

const ROOM_PATH = /^\/room\/([A-Z]{4})\/ws$/;
const ROOM_API_PATH = /^\/api\/rooms\/([A-Z]{4})$/;
const ROOM_QR_PATH = /^\/api\/rooms\/([A-Z]{4})\/join\.svg$/;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === 'POST' && url.pathname === '/api/rooms') {
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = makeRoomCode(Math.random);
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
