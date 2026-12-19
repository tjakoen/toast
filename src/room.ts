// One Durable Object per room. It holds the sockets (hibernation API, so an idle room costs
// nothing), persists the state, and pushes HTML fragments. Every rule lives in room-state.ts.

import { DurableObject } from 'cloudflare:workers';
import { errorUpdate, viewFor } from './fragments.ts';
import {
  GAMES, RoomError, advanceHotTakes, bump, createRoom, disconnect, hydrate, join, move,
  startHotTakes, submitTake, voteHotTakes,
  type GameId, type HotTakesMode, type RoomState, type Vote,
} from './room-state.ts';

export interface Env {
  ROOMS: DurableObjectNamespace<RoomDO>;
  ASSETS: Fetcher;
}

type Msg =
  | { t: 'join'; name: string; avatar: string; pid?: string }
  | { t: 'move'; x: number; y: number }
  | { t: 'bump' }
  | { t: 'start_hot_takes'; mode: HotTakesMode }
  | { t: 'advance' }
  | { t: 'submit_take'; text: string }
  | { t: 'vote'; choice: Vote };

interface Attachment {
  playerId: string | null;
  surface: 'counter' | 'host' | 'play';
}

const VALID_PID = /^[A-Za-z0-9_-]{1,64}$/;

function attachment(ws: WebSocket): Attachment {
  const a = ws.deserializeAttachment() as Partial<Attachment> | null;
  const surface = a?.surface === 'host' || a?.surface === 'play' ? a.surface : 'counter';
  return { playerId: typeof a?.playerId === 'string' ? a.playerId : null, surface };
}

function parse(raw: string): Msg {
  let m: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not object');
    m = parsed as Record<string, unknown>;
  } catch {
    throw new Error('Message must be JSON');
  }
  if (m.t === 'join' && typeof m.name === 'string') {
    const pid = typeof m.pid === 'string' && VALID_PID.test(m.pid) ? m.pid : undefined;
    return { t: 'join', name: m.name, avatar: String(m.avatar ?? ''), pid };
  }
  if (m.t === 'move' && Number.isFinite(m.x) && Number.isFinite(m.y)) {
    return { t: 'move', x: m.x as number, y: m.y as number };
  }
  if (m.t === 'bump') return { t: 'bump' };
  if (m.t === 'start_hot_takes' && (m.mode === 'classic' || m.mode === 'split')) {
    return { t: 'start_hot_takes', mode: m.mode };
  }
  if (m.t === 'advance') return { t: 'advance' };
  if (m.t === 'submit_take' && typeof m.text === 'string') return { t: 'submit_take', text: m.text };
  if (m.t === 'vote' && (m.choice === 'agree' || m.choice === 'disagree')) {
    return { t: 'vote', choice: m.choice };
  }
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
    for (const ws of this.ctx.getWebSockets()) {
      const a = attachment(ws);
      try {
        ws.send(await viewFor(next, a.surface, a.playerId));
      } catch {
        // A socket that just closed is skipped; the next save tries the rest.
      }
    }
  }

  override async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const code = url.pathname.split('/')[2] ?? '';
    const surfaceParam = url.searchParams.get('surface');
    const surface = surfaceParam === 'host' || surfaceParam === 'play' ? surfaceParam : 'counter';
    const state = await this.load(code);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const pair = new WebSocketPair();
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(pair[1], [id]);
    pair[1].serializeAttachment({ playerId: null, surface } satisfies Attachment);
    // A screen that just connected sees the room as it stands, before anyone acts.
    pair[1].send(await viewFor(state, surface, null));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const socketId = this.ctx.getTags(ws)[0]!;
    const att = attachment(ws);
    const s = await this.load('');
    try {
      const msg = parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
      if (msg.t === 'join') {
        const pid = msg.pid ?? att.playerId ?? socketId;
        ws.serializeAttachment({ playerId: pid, surface: att.surface } satisfies Attachment);
        await this.save(join(s, { id: pid, name: msg.name, avatar: msg.avatar }, Date.now()));
        return;
      }
      const pid = att.playerId ?? socketId;
      const hostActor = att.surface === 'host' ? ({ host: true } as const) : pid;
      if (msg.t === 'bump') await this.save(bump(s, pid, Date.now()));
      else if (msg.t === 'move') await this.save(move(s, pid, msg.x, msg.y));
      else if (msg.t === 'start_hot_takes') await this.save(startHotTakes(s, hostActor, msg.mode));
      else if (msg.t === 'advance') await this.save(advanceHotTakes(s, hostActor));
      else if (msg.t === 'submit_take') await this.save(submitTake(s, pid, msg.text));
      else if (msg.t === 'vote') await this.save(voteHotTakes(s, pid, msg.choice));
    } catch (e) {
      // The player sees why; the room carries on.
      const text = e instanceof RoomError ? e.message : 'That did not work. Try again.';
      ws.send(errorUpdate(text));
    }
  }

  override async webSocketClose(ws: WebSocket) {
    const pid = attachment(ws).playerId;
    if (!pid) return;
    // A refreshed page opens its new socket before the old one closes: stay online if any
    // other socket still carries this player id.
    const stillHere = this.ctx.getWebSockets().some((other) => other !== ws && attachment(other).playerId === pid);
    if (stillHere) return;
    const s = await this.load('');
    const next = disconnect(s, pid);
    if (next !== s) await this.save(next);
  }
}

export const isGame = (g: string): g is GameId => (GAMES as readonly string[]).includes(g);
