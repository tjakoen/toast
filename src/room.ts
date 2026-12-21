// One Durable Object per room. It holds the sockets (hibernation API, so an idle room costs
// nothing), persists the state, and pushes HTML fragments. Every rule lives in room-state.ts.

import { DurableObject } from 'cloudflare:workers';
import { arenaMove, arenaPunch, arenaUse } from './arena.ts';
import { arenaState, errorUpdate, hostAwayUpdate, hostPromoUpdate, hostVoteUpdate, townState, viewFor } from './fragments.ts';
import {
  EMOTES, GAMES, HOST_GRACE_MS, RINGS, RoomError, advanceHotTakes, bump, claimHost, closeElection, closeTown, electionWinner, handOver, openElection, voteHost, configureHotTakes, createRoom, disconnect, emote,
  hydrate, join, jumpTo, openTown, setRoomTheme, skipTown, startHotTakes, submitTake, voteHotTakes, walk,
  type Emote, type GameId, type HotTakesMode, type Phase, type RoomState, type RoomTheme, type Vote,
} from './room-state.ts';

export interface Env {
  ROOMS: DurableObjectNamespace<RoomDO>;
  ASSETS: Fetcher;
  /** Milliseconds the host screen may be gone before the players vote on a new host. Tests shorten it. */
  HOST_GRACE_MS?: string;
}

type Msg =
  | { t: 'join'; name: string; avatar: string; pid?: string; seat?: string }
  | { t: 'move'; x: number; y: number }
  | { t: 'jump'; game: GameId }
  | { t: 'emote'; kind: Emote }
  | { t: 'arena'; x: number; y: number; f: number }
  | { t: 'punch' }
  | { t: 'use' }
  | { t: 'town_open'; seconds: number | null }
  | { t: 'town_skip' }
  | { t: 'bump' }
  | { t: 'claim_host'; key: string }
  | { t: 'vote_host'; candidate: string }
  | { t: 'set_theme'; theme: RoomTheme }
  | { t: 'start_hot_takes'; mode: HotTakesMode; game: number }
  | { t: 'set_game'; mode?: HotTakesMode; rounds?: number }
  | { t: 'advance'; phase: Phase; round: number; serial: number }
  | { t: 'submit_take'; text: string; round: number; serial: number }
  | { t: 'vote'; choice: Vote; round: number; serial: number };

interface Attachment {
  playerId: string | null;
  surface: 'counter' | 'host' | 'play';
  hostKey: string | null;
  revoked: boolean;
}

const VALID_PID = /^[A-Za-z0-9_-]{1,64}$/;
const SOFT_MS = 90;
/** Votes in a burst refresh everyone else's screen once per this window. */
const VOTE_FAN_MS = 150;
/** One error update per screen in this window; the rest of a burst is dropped. */
const ERROR_GAP_MS = 400;
const PERSIST_MS = 3000;
const VALID_HOST_KEY = /^[A-Za-z0-9_-]{16,64}$/;
const PHASES: readonly Phase[] = ['town', 'lobby', 'prompt', 'answer', 'reveal', 'score'];

function attachment(ws: WebSocket): Attachment {
  const a = ws.deserializeAttachment() as Partial<Attachment> | null;
  const surface = a?.surface === 'host' || a?.surface === 'play' ? a.surface : 'counter';
  return {
    playerId: typeof a?.playerId === 'string' ? a.playerId : null,
    surface,
    hostKey: typeof a?.hostKey === 'string' ? a.hostKey : null,
    revoked: a?.revoked === true,
  };
}

function wholeNumber(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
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
    const seat = typeof m.seat === 'string' && VALID_PID.test(m.seat) ? m.seat : undefined;
    return { t: 'join', name: m.name, avatar: String(m.avatar ?? ''), pid, seat };
  }
  if (m.t === 'move' && Number.isFinite(m.x) && Number.isFinite(m.y)) {
    return { t: 'move', x: m.x as number, y: m.y as number };
  }
  if (m.t === 'jump' && typeof m.game === 'string' && RINGS.some((r) => r.game === m.game)) {
    return { t: 'jump', game: m.game as GameId };
  }
  if (m.t === 'arena' && typeof m.x === 'number' && typeof m.y === 'number') return { t: 'arena', x: m.x, y: m.y, f: typeof m.f === 'number' ? m.f : 1 };
  if (m.t === 'punch') return { t: 'punch' };
  if (m.t === 'use') return { t: 'use' };
  if (m.t === 'emote' && typeof m.kind === 'string' && (EMOTES as readonly string[]).includes(m.kind)) {
    return { t: 'emote', kind: m.kind as Emote };
  }
  if (m.t === 'town_open') return { t: 'town_open', seconds: wholeNumber(m.seconds) };
  if (m.t === 'town_skip') return { t: 'town_skip' };
  if (m.t === 'bump') return { t: 'bump' };
  if (m.t === 'claim_host' && typeof m.key === 'string' && VALID_HOST_KEY.test(m.key)) {
    return { t: 'claim_host', key: m.key };
  }
  if (m.t === 'vote_host' && typeof m.candidate === 'string' && m.candidate.length > 0 && m.candidate.length <= 80) {
    return { t: 'vote_host', candidate: m.candidate };
  }
  if (m.t === 'set_theme' && (m.theme === 'oven' || m.theme === 'christmas' || m.theme === 'halloween')) {
    return { t: 'set_theme', theme: m.theme };
  }
  if (m.t === 'start_hot_takes' && (m.mode === 'classic' || m.mode === 'split')) {
    const game = wholeNumber(m.game);
    if (game !== null) return { t: 'start_hot_takes', mode: m.mode, game };
  }
  if (m.t === 'set_game') {
    const mode = m.mode === 'classic' || m.mode === 'split' ? m.mode : undefined;
    const rounds = m.rounds === undefined || m.rounds === '' ? undefined : wholeNumber(m.rounds);
    if (rounds !== null) return { t: 'set_game', mode, rounds };
  }
  if (m.t === 'advance' && PHASES.includes(m.phase as Phase)) {
    const round = wholeNumber(m.round);
    const serial = wholeNumber(m.game);
    if (round !== null && serial !== null) return { t: 'advance', phase: m.phase as Phase, round, serial };
  }
  if (m.t === 'submit_take' && typeof m.text === 'string') {
    const round = wholeNumber(m.round);
    const serial = wholeNumber(m.game);
    if (round !== null && serial !== null) return { t: 'submit_take', text: m.text, round, serial };
  }
  if (m.t === 'vote' && (m.choice === 'agree' || m.choice === 'disagree')) {
    const round = wholeNumber(m.round);
    const serial = wholeNumber(m.game);
    if (round !== null && serial !== null) return { t: 'vote', choice: m.choice, round, serial };
  }
  throw new Error(`Unknown message: ${raw.slice(0, 80)}`);
}

export class RoomDO extends DurableObject<Env> {
  private state: RoomState | null = null;

  private async existing(): Promise<RoomState | null> {
    if (!this.state) {
      const stored = await this.ctx.storage.get<RoomState>('state');
      if (stored) this.state = hydrate(stored);
    }
    return this.state;
  }

  private async load(code: string): Promise<RoomState> {
    const state = await this.existing();
    if (state) return state;
    this.state = createRoom(code);
    return this.state;
  }

  /** Is a proven host screen connected? Anything other than the closing socket counts. */
  private hostHere(state: RoomState | null, except?: WebSocket): boolean {
    if (!state?.hostKey) return false;
    return this.ctx.getWebSockets().some((o) => {
      if (o === except) return false;
      const a = attachment(o);
      return a.surface === 'host' && !a.revoked && a.hostKey === state.hostKey;
    });
  }

  private electionTimer: ReturnType<typeof setTimeout> | null = null;

  /** After the grace period with no host screen, the players are asked who hosts next. */
  private armElection() {
    if (this.electionTimer) return;
    this.electionTimer = setTimeout(async () => {
      this.electionTimer = null;
      const s = await this.existing();
      if (!s || this.hostHere(s)) return;
      const next = openElection(s, Date.now());
      if (next !== s) await this.save(next);
    }, Number(this.env.HOST_GRACE_MS) || HOST_GRACE_MS);
  }

  /** Phones are told when the host screen drops and when it returns. */
  private tellPhones(away: boolean) {
    const text = hostAwayUpdate(away);
    for (const ws of this.ctx.getWebSockets()) {
      if (attachment(ws).surface !== 'play') continue;
      try { ws.send(text); } catch { /* a socket that just closed is skipped */ }
    }
  }

  private async push(ws: WebSocket, state: RoomState) {
    const a = attachment(ws);
    if (a.revoked) return;
    // A full screen replaces whatever the soft updates last said, so the next one must not be skipped.
    this.lastSent.delete(ws);
    // An unproven host screen never sees the host view.
    if (a.surface === 'host' && (!a.hostKey || state.hostKey !== a.hostKey)) return;
    try {
      ws.send(await viewFor(state, a.surface, a.playerId));
      if (a.surface === 'play') ws.send(hostVoteUpdate(state, a.playerId));
    } catch {
      // A socket that just closed is skipped; the next save tries the rest.
    }
  }

  private async save(next: RoomState) {
    const hadVote = this.state?.townEndsAt != null;
    this.state = next;
    this.dirty = false;
    this.lastPut = Date.now();
    await this.ctx.storage.put('state', next);
    if (next.townEndsAt !== null) await this.ctx.storage.setAlarm(next.townEndsAt);
    else if (hadVote) await this.ctx.storage.deleteAlarm();
    for (const ws of this.ctx.getWebSockets()) await this.push(ws, next);
  }

  private viewTimer = false;

  /**
   * Votes arrive in a burst when the host opens voting. The rules and the stored copy run at once and
   * the voter sees their own vote at once, but everyone else's screen is refreshed once per window,
   * not once per vote, or a room of N players sends N full screens to N phones.
   */
  private async saveVote(next: RoomState, voter: WebSocket) {
    this.state = next;
    this.dirty = false;
    this.lastPut = Date.now();
    await this.ctx.storage.put('state', next);
    await this.push(voter, next);
    if (this.viewTimer) return;
    this.viewTimer = true;
    setTimeout(() => { void this.fanOut(); }, VOTE_FAN_MS);
  }

  private async fanOut() {
    this.viewTimer = false;
    const s = this.state;
    if (!s) return;
    for (const ws of this.ctx.getWebSockets()) await this.push(ws, s);
  }

  // Walking and emoting change the room many times a second. The rules run at once, but the screens
  // hear about it at most every SOFT_MS, and only as the small town fragment, and the stored copy
  // is refreshed every few seconds instead of on every step.
  private dirty = false;
  /** What each screen was last sent in a soft update, so an unchanged view is not sent again. */
  private lastSent = new WeakMap<WebSocket, string>();
  /** When each screen last got an error, so a noisy client cannot flood itself. */
  private lastError = new WeakMap<WebSocket, number>();
  private flushing = false;
  private lastPut = 0;

  private async saveSoft(next: RoomState) {
    this.state = next;
    this.dirty = true;
    if (this.flushing) return;
    this.flushing = true;
    setTimeout(() => { void this.flush(); }, SOFT_MS);
  }

  private async flush() {
    this.flushing = false;
    const state = this.state;
    if (!state || !this.dirty) return;
    this.dirty = false;
    const now = Date.now();
    if (now - this.lastPut > PERSIST_MS) {
      this.lastPut = now;
      await this.ctx.storage.put('state', state);
    }
    for (const ws of this.ctx.getWebSockets()) {
      const a = attachment(ws);
      if (a.revoked || a.surface === 'counter') continue;
      if (a.surface === 'host' && (!a.hostKey || state.hostKey !== a.hostKey)) continue;
      try {
        const body = townState(state, a.playerId, now) + arenaState(state, a.playerId, now);
        // A screen whose view did not change hears nothing. The clock inside the frame is left out of
        // the comparison, or every frame would differ.
        const key = body.replace(/data-now="\d+"/g, '');
        if (this.lastSent.get(ws) === key) continue;
        this.lastSent.set(ws, key);
        ws.send(body);
      } catch {
        // A socket that just closed is skipped.
      }
    }
  }

  /** The vote clock ran out: the leading game starts. */
  override async alarm() {
    const s = await this.existing();
    if (!s || s.townEndsAt === null) return;
    try {
      await this.save(closeTown(s, Math.max(Date.now(), s.townEndsAt)));
    } catch {
      // The vote was closed some other way first; nothing to do.
    }
  }

  override async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const parts = url.pathname.split('/');
    const code = parts[2] ?? '';
    if (parts[1] === 'status') {
      if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
      const room = await this.existing();
      return new Response(null, { status: room ? 204 : 404 });
    }
    if (parts[1] === 'init') {
      if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      let body: unknown;
      try {
        body = await req.json();
      } catch {
        return new Response('Bad request', { status: 400 });
      }
      const hostKey = (body as { hostKey?: unknown } | null)?.hostKey;
      if (typeof hostKey !== 'string' || !VALID_HOST_KEY.test(hostKey)) {
        return new Response('Bad host key', { status: 400 });
      }
      const existing = this.state ?? await this.ctx.storage.get<RoomState>('state');
      if (existing) return new Response('Room already exists', { status: 409 });
      const initial = createRoom(code, hostKey);
      this.state = initial;
      await this.ctx.storage.put('state', initial);
      return new Response(null, { status: 204 });
    }
    const state = await this.existing();
    if (!state) return new Response('Room not found', { status: 404 });
    const surfaceParam = url.searchParams.get('surface');
    const surface = surfaceParam === 'host' || surfaceParam === 'play' ? surfaceParam : 'counter';
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const pair = new WebSocketPair();
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(pair[1], [id]);
    pair[1].serializeAttachment({ playerId: null, surface, hostKey: null, revoked: false } satisfies Attachment);
    // A screen that just connected sees the room as it stands; the host screen waits to
    // claim the host key before it receives the host view.
    if (surface !== 'host') pair[1].send(await viewFor(state, surface, null));
    if (surface === 'play' && state.hostKey && !this.hostHere(state)) { pair[1].send(hostAwayUpdate(true)); this.armElection(); }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const socketId = this.ctx.getTags(ws)[0]!;
    const att = attachment(ws);
    if (att.revoked) {
      try {
        ws.send(errorUpdate('This screen was replaced.'));
      } catch {
        // Already closed.
      }
      return;
    }
    const s = await this.load('');
    try {
      const msg = parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
      if (msg.t === 'claim_host') {
        if (att.surface !== 'host') throw new RoomError('not-host', 'Only the host screen can claim host.');
        let next = closeElection(claimHost(s, msg.key));
        ws.serializeAttachment({ ...att, hostKey: msg.key } satisfies Attachment);
        if (next !== s) await this.save(next);
        else await this.push(ws, next);
        if (this.electionTimer) { clearTimeout(this.electionTimer); this.electionTimer = null; }
        this.tellPhones(false);
        return;
      }
      if (msg.t === 'join') {
        const pid = msg.pid ?? att.playerId ?? socketId;
        let next = join(s, { id: pid, name: msg.name, avatar: msg.avatar, seat: msg.seat }, Date.now());
        // One socket holds one seat: moving to another id frees the old one instead of leaving a ghost that can vote.
        if (att.playerId && att.playerId !== pid) next = disconnect(next, att.playerId);
        // Bind only after the join is accepted, then revoke any older socket on this seat.
        ws.serializeAttachment({ ...att, playerId: pid } satisfies Attachment);
        for (const other of this.ctx.getWebSockets()) {
          if (other === ws) continue;
          const oa = attachment(other);
          if (oa.playerId !== pid) continue;
          other.serializeAttachment({ ...oa, playerId: null, revoked: true } satisfies Attachment);
          try {
            other.close(4001, 'replaced');
          } catch {
            // Already closing.
          }
        }
        await this.save(next);
        return;
      }
      const pid = att.playerId ?? socketId;
      const hostActor = { hostKey: att.surface === 'host' ? att.hostKey ?? '' : '' };
      if (msg.t === 'bump') await this.save(bump(s, pid, Date.now()));
      else if (msg.t === 'move') {
        const next = walk(s, pid, msg.x, msg.y);
        if (next !== s) await this.saveSoft(next);
      }
      else if (msg.t === 'arena') {
        const next = arenaMove(s, pid, msg.x, msg.y, msg.f, Date.now());
        if (next !== s) await this.saveSoft(next);
      }
      else if (msg.t === 'punch') {
        const next = arenaPunch(s, pid, Date.now());
        if (next !== s) await this.saveSoft(next);
      }
      else if (msg.t === 'use') {
        const next = arenaUse(s, pid, Date.now());
        if (next !== s) await this.saveSoft(next);
      }
      else if (msg.t === 'jump') await this.saveSoft(jumpTo(s, pid, msg.game));
      else if (msg.t === 'emote') {
        const next = emote(s, pid, msg.kind, Date.now());
        if (next !== s) await this.saveSoft(next);
      }
      else if (msg.t === 'vote_host') {
        let next = voteHost(s, pid, msg.candidate);
        const winner = electionWinner(next);
        if (!winner) await this.save(next);
        else {
          // The old host screen is cut loose first, so the save below never shows it the new key's room.
          const key = crypto.randomUUID();
          next = handOver(next, winner, key);
          for (const other of this.ctx.getWebSockets()) {
            const oa = attachment(other);
            if (oa.surface !== 'host') continue;
            other.serializeAttachment({ ...oa, revoked: true } satisfies Attachment);
            try { other.close(4002, 'handed over'); } catch { /* Already closing. */ }
          }
          await this.save(next);
          for (const other of this.ctx.getWebSockets()) {
            const oa = attachment(other);
            if (oa.surface === 'play' && oa.playerId === winner && !oa.revoked) {
              try { other.send(hostPromoUpdate(next.code, key)); } catch { /* A closing socket is skipped. */ }
            }
          }
          this.tellPhones(false);
        }
      }
      else if (msg.t === 'town_open') await this.save(openTown(s, hostActor, Date.now(), msg.seconds ?? undefined));
      else if (msg.t === 'town_skip') await this.save(skipTown(s, hostActor));
      else if (msg.t === 'set_theme') await this.save(setRoomTheme(s, hostActor, msg.theme));
      else if (msg.t === 'start_hot_takes') {
        await this.save(startHotTakes(s, hostActor, msg.mode, { gameCount: msg.game }));
      }
      else if (msg.t === 'set_game') {
        await this.save(configureHotTakes(s, hostActor, { mode: msg.mode, rounds: msg.rounds }));
      }
      else if (msg.t === 'advance') {
        await this.save(advanceHotTakes(s, hostActor, { phase: msg.phase, round: msg.round, serial: msg.serial }));
      } else if (msg.t === 'submit_take') {
        await this.save(submitTake(s, pid, msg.text, { round: msg.round, serial: msg.serial }));
      } else if (msg.t === 'vote') {
        await this.saveVote(voteHotTakes(s, pid, msg.choice, { round: msg.round, serial: msg.serial }), ws);
      }
    } catch (e) {
      // The player sees why; the room carries on.
      const text = e instanceof RoomError ? e.message : 'That did not work. Try again.';
      const at = Date.now();
      if (at - (this.lastError.get(ws) ?? 0) >= ERROR_GAP_MS) {
        this.lastError.set(ws, at);
        ws.send(errorUpdate(text));
      }
    }
  }

  override async webSocketClose(ws: WebSocket) {
    const att = attachment(ws);
    if (att.surface === 'host' && att.hostKey && !att.revoked && !this.hostHere(this.state ?? (await this.existing()), ws)) { this.tellPhones(true); this.armElection(); }
    if (!att.playerId || att.revoked) return;
    const pid = att.playerId;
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
