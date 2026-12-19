// One Durable Object per room. It holds the sockets (hibernation API, so an idle room costs
// nothing), persists the state, and pushes HTML fragments. Every rule lives in room-state.ts.

import { DurableObject } from 'cloudflare:workers';
import { esc, roomUpdate } from './fragments.ts';
import { GAMES, RoomError, bump, createRoom, hydrate, join, leave, move, type GameId, type RoomState } from './room-state.ts';

export interface Env {
  ROOMS: DurableObjectNamespace<RoomDO>;
  ASSETS: Fetcher;
}

type Msg =
  | { t: 'join'; name: string; avatar: string }
  | { t: 'move'; x: number; y: number }
  | { t: 'bump' };

function parse(raw: string): Msg {
  const m = JSON.parse(raw) as Partial<Msg> & { t?: string };
  if (m.t === 'join' && typeof m.name === 'string') return { t: 'join', name: m.name, avatar: String((m as { avatar?: unknown }).avatar ?? '') };
  if (m.t === 'move' && Number.isFinite(m.x) && Number.isFinite(m.y)) return { t: 'move', x: m.x as number, y: m.y as number };
  if (m.t === 'bump') return { t: 'bump' };
  throw new Error(`Unknown message: ${raw.slice(0, 80)}`);
}

export class RoomDO extends DurableObject<Env> {
  private state: RoomState | null = null;

  private async load(code: string): Promise<RoomState> {
    if (!this.state) {
      const stored = await this.ctx.storage.get<RoomState>('state');
      this.state = stored ? hydrate(stored) : createRoom(code);
    }
    return this.state;
  }

  private async save(next: RoomState) {
    this.state = next;
    await this.ctx.storage.put('state', next);
    const html = await roomUpdate(next);
    for (const ws of this.ctx.getWebSockets()) ws.send(html);
  }

  override async fetch(req: Request): Promise<Response> {
    const code = new URL(req.url).pathname.split('/')[2] ?? '';
    const state = await this.load(code);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const pair = new WebSocketPair();
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(pair[1], [id]);
    // A phone that just connected sees the room as it stands, before anyone acts.
    pair[1].send(await roomUpdate(state));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const id = this.ctx.getTags(ws)[0]!;
    const s = await this.load('');
    try {
      const msg = parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
      if (msg.t === 'join') await this.save(join(s, { id, name: msg.name, avatar: msg.avatar }, Date.now()));
      else if (msg.t === 'bump') await this.save(bump(s, id, Date.now()));
      else await this.save(move(s, id, msg.x, msg.y));
    } catch (e) {
      // The player sees why; the room carries on.
      const text = e instanceof RoomError ? e.message : 'That did not work. Try again.';
      ws.send(`<div id="toast-error" hx-swap-oob="true" role="alert">${esc(text)}</div>`);
    }
  }

  override async webSocketClose(ws: WebSocket) {
    const id = this.ctx.getTags(ws)[0]!;
    await this.save(leave(await this.load(''), id));
  }
}

export const isGame = (g: string): g is GameId => (GAMES as readonly string[]).includes(g);
