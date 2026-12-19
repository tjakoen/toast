// The Worker: static assets for every page, a room-code mint, and the WebSocket door to each
// room's Durable Object. Nothing else runs here.

import { makeRoomCode } from './room-state.ts';
import type { Env } from './room.ts';

export { RoomDO } from './room.ts';

const ROOM_PATH = /^\/room\/([A-Z]{4})\/ws$/;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === 'POST' && url.pathname === '/api/rooms') {
      const code = makeRoomCode(Math.random);
      return Response.json({ code });
    }

    const m = url.pathname.match(ROOM_PATH);
    if (m) {
      const room = env.ROOMS.get(env.ROOMS.idFromName(m[1]!));
      return room.fetch(req);
    }

    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
