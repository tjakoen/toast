// One Durable Object per room. It holds the sockets (hibernation API, so an idle room costs
// nothing), persists the state, and pushes HTML fragments. Every rule lives in room-state.ts.

import { DurableObject } from 'cloudflare:workers';
import { arenaMove, arenaPunch, arenaUse } from './arena.ts';
import { arenaState, errorUpdate, hostAwayUpdate, hostPromoUpdate, hostVoteUpdate, townState, viewFor } from './fragments.ts';
import { EMOTES, GAMES, RINGS, THEMES, type Emote, type GameId, type HotTakesMode, type Phase, type RoomState, type RoomTheme } from './state-types.ts';
import { HOST_GRACE_MS, RoomError, actGame, advanceGame, autoAdvance, autoReveal, bump, claimHost, closeElection, closePodium, closeTown, configureGame, createRoom, disconnect, electionWinner, emote, handOver, hydrate, join, jumpTo, kick, openElection, openPodium, openTown, resetSession, resumeTimers, scheduleElection, setAutoAdvance, setAutoReveal, setRoomTheme, setWatching, skipTown, startGame, voteHost, walk } from './room-state.ts';
import { MAX_FRAME_BYTES, MAX_SOCKETS, frameBytes, take, type Bucket } from './limits.ts';
import type { AdvanceExpect, ConfigureOptions, GameOptions, PlayerAction } from './game-module.ts';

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
  | { t: 'kick'; id: string }
  | { t: 'set_theme'; theme: RoomTheme }
  | { t: 'start_game'; id: GameId; game: number; options: GameOptions }
  | { t: 'configure_game'; id: GameId; options: ConfigureOptions }
  | { t: 'set_auto'; on: boolean }
  | { t: 'set_auto_reveal'; on: boolean }
  | { t: 'advance'; phase: Phase; round: number; serial: number }
  | { t: 'act'; action: PlayerAction }
  | { t: 'set_watching'; on: boolean }
  | { t: 'podium_open' }
  | { t: 'podium_close' }
  | { t: 'reset_session' };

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
const PERSIST_MS = 3000;
/** Up to this many sockets, a join or disconnect pushes every screen; past it, only the screens that need it. */
const IMMEDIATE_FANOUT = 16;
type SavePush = 'all' | 'join' | 'host';
/** A repeated identical error on one socket is not sent again inside this window. */
const ERROR_REPEAT_MS = 2000;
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

function parseGivenOptions(m: Record<string, unknown>): { mode?: HotTakesMode; rounds?: number; pack?: string; wagers?: boolean } | null {
  const out: { mode?: HotTakesMode; rounds?: number; pack?: string; wagers?: boolean } = {};
  if (m.mode !== undefined && m.mode !== '') {
    if (m.mode !== 'classic' && m.mode !== 'split') return null;
    out.mode = m.mode;
  }
  if (m.rounds !== undefined && m.rounds !== '') {
    const rounds = wholeNumber(m.rounds);
    if (rounds === null) return null;
    out.rounds = rounds;
  }
  if (m.pack !== undefined && m.pack !== '') {
    if (typeof m.pack !== 'string' || !/^[A-Za-z0-9 -]{1,40}$/.test(m.pack)) return null;
    out.pack = m.pack;
  }
  if (m.wagers !== undefined && m.wagers !== '') {
    const raw = m.wagers;
    const on = raw === true || raw === '1' || raw === 'on' ? true : raw === false || raw === '0' || raw === 'off' ? false : null;
    if (on === null) return null;
    out.wagers = on;
  }
  return out;
}

function parseGivenGame(m: Record<string, unknown>): GameId | null {
  return typeof m.id === 'string' && (GAMES as readonly string[]).includes(m.id) ? m.id as GameId : null;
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
  if (m.t === 'kick' && typeof m.id === 'string' && VALID_PID.test(m.id)) {
    return { t: 'kick', id: m.id };
  }
  if (m.t === 'set_theme' && typeof m.theme === 'string' && (THEMES as readonly string[]).includes(m.theme)) {
    return { t: 'set_theme', theme: m.theme as RoomTheme };
  }
  // Generic game protocol. A new game adds a module; this parser never changes.
  if (m.t === 'start_game') {
    const id = parseGivenGame(m);
    const game = wholeNumber(m.game);
    const options = parseGivenOptions(m);
    if (id && game !== null && options) return { t: 'start_game', id, game, options };
  }
  if (m.t === 'configure_game') {
    const id = parseGivenGame(m);
    const options = parseGivenOptions(m);
    if (id && options) return { t: 'configure_game', id, options };
  }
  if (m.t === 'act' && typeof m.action === 'string' && /^[a-z-]{1,24}$/.test(m.action)) {
    const action: PlayerAction = { action: m.action };
    if (m.round !== undefined && m.round !== '') {
      const round = wholeNumber(m.round);
      if (round === null) throw new Error('Bad round');
      action.round = round;
    }
    if (m.game !== undefined && m.game !== '') {
      const serial = wholeNumber(m.game);
      if (serial === null) throw new Error('Bad game serial');
      action.serial = serial;
    }
    if (typeof m.choice === 'string' || typeof m.choice === 'number') action.choice = m.choice;
    if (typeof m.value === 'number' || typeof m.value === 'string') action.value = m.value;
    if (typeof m.text === 'string') action.text = m.text;
    return { t: 'act', action };
  }
  if (m.t === 'set_watching') {
    const on = m.on === true || m.on === '1' || m.on === 'on' ? true : m.on === false || m.on === '0' || m.on === 'off' || m.on === '' ? false : null;
    if (on !== null) return { t: 'set_watching', on };
  }
  if (m.t === 'podium_open') return { t: 'podium_open' };
  if (m.t === 'podium_close') return { t: 'podium_close' };
  if (m.t === 'reset_session') return { t: 'reset_session' };
  // Older message names still parse into the same generic envelope for existing clients/tests.
  if (m.t === 'start_hot_takes' && (m.mode === 'classic' || m.mode === 'split')) {
    const game = wholeNumber(m.game);
    if (game !== null) return { t: 'start_game', id: 'hot-takes', game, options: { mode: m.mode } };
  }
  if (m.t === 'start_trivia' || m.t === 'start_estimate') {
    const game = wholeNumber(m.game);
    if (game !== null) return { t: 'start_game', id: m.t === 'start_trivia' ? 'trivia' : 'estimate-it', game, options: {} };
  }
  if (m.t === 'set_game') {
    const mode = m.mode === 'classic' || m.mode === 'split' ? m.mode : undefined;
    const rounds = m.rounds === undefined || m.rounds === '' ? undefined : wholeNumber(m.rounds);
    if (rounds !== null) return { t: 'configure_game', id: 'hot-takes', options: { mode, rounds } };
  }
  if (m.t === 'set_trivia' || m.t === 'set_estimate') {
    const rounds = m.rounds === undefined || m.rounds === '' ? undefined : wholeNumber(m.rounds);
    if (rounds !== null) return { t: 'configure_game', id: m.t === 'set_trivia' ? 'trivia' : 'estimate-it', options: { rounds } };
  }
  if (m.t === 'set_auto') {
    const raw = m.on;
    const on = raw === true || raw === '1' || raw === 'on' ? true : raw === false || raw === '0' || raw === 'off' ? false : null;
    if (on !== null) return { t: 'set_auto', on };
  }
  if (m.t === 'set_auto_reveal') {
    const raw = m.on;
    const on = raw === true || raw === '1' || raw === 'on' ? true : raw === false || raw === '0' || raw === 'off' ? false : null;
    if (on !== null) return { t: 'set_auto_reveal', on };
  }
  if (m.t === 'advance' && PHASES.includes(m.phase as Phase)) {
    const round = wholeNumber(m.round);
    const serial = wholeNumber(m.game);
    if (round !== null && serial !== null) return { t: 'advance', phase: m.phase as Phase, round, serial };
  }
  if (m.t === 'submit_take' && typeof m.text === 'string') {
    const round = wholeNumber(m.round), serial = wholeNumber(m.game);
    if (round !== null && serial !== null) return { t: 'act', action: { action: 'take', text: m.text, round, serial } };
  }
  if (m.t === 'vote' && (m.choice === 'agree' || m.choice === 'disagree')) {
    const round = wholeNumber(m.round), serial = wholeNumber(m.game);
    if (round !== null && serial !== null) return { t: 'act', action: { action: 'vote', choice: m.choice, round, serial } };
  }
  if (m.t === 'trivia_answer') {
    const choice = wholeNumber(m.choice), round = wholeNumber(m.round), serial = wholeNumber(m.game);
    if (choice !== null && round !== null && serial !== null) return { t: 'act', action: { action: 'answer', choice, round, serial } };
  }
  if (m.t === 'estimate_submit') {
    const value = typeof m.value === 'number' ? m.value : typeof m.value === 'string' && m.value.trim() !== '' ? Number(m.value) : NaN;
    const round = wholeNumber(m.round), serial = wholeNumber(m.game);
    if (Number.isFinite(value) && round !== null && serial !== null) return { t: 'act', action: { action: 'estimate', value, round, serial } };
  }
  throw new Error(`Unknown message: ${raw.slice(0, 80)}`);
}

export class RoomDO extends DurableObject<Env> {
  private state: RoomState | null = null;

  private async existing(): Promise<RoomState | null> {
    if (!this.state) {
      const stored = await this.ctx.storage.get<RoomState>('state');
      if (stored) {
        const loaded = hydrate(stored);
        const resumed = resumeTimers(loaded, Date.now());
        this.state = resumed;
        if (resumed !== loaded) {
          await this.ctx.storage.put('state', resumed);
          await this.syncAlarm(resumed);
        }
      }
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

  private graceMs(): number {
    return Number(this.env.HOST_GRACE_MS) || HOST_GRACE_MS;
  }

  /** The next time the room needs attention: the town vote closes or the host grace period ends. */
  private alarmTime(state: RoomState): number | null {
    const due: number[] = [];
    if (state.townEndsAt !== null) due.push(state.townEndsAt);
    if (state.electionDueAt != null && !state.election) due.push(state.electionDueAt);
    if (state.election?.endsAt != null) due.push(state.election.endsAt);
    if (state.autoAdvance !== false && state.phaseEndsAt != null) due.push(state.phaseEndsAt);
    return due.length ? Math.min(...due) : null;
  }

  private async syncAlarm(state: RoomState) {
    const at = this.alarmTime(state);
    if (at !== null) await this.ctx.storage.setAlarm(at);
    else await this.ctx.storage.deleteAlarm();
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
      // Always send the vote fragment with a full screen: an empty hidden fragment clears any
      // stale host-vote dialog, even after a Durable Object hibernation forgot in-memory state.
      if (a.surface === 'play') ws.send(hostVoteUpdate(state, a.playerId));
    } catch {
      // A socket that just closed is skipped; the next save tries the rest.
    }
  }

  private async save(next: RoomState, push: SavePush = 'all', actor?: WebSocket) {
    this.state = next;
    this.dirty = false;
    this.lastPut = Date.now();
    if (this.persistTimer) { clearTimeout(this.persistTimer); this.persistTimer = null; }
    await this.ctx.storage.put('state', next);
    await this.syncAlarm(next);
    const sockets = this.ctx.getWebSockets();
    const isHost = (ws: WebSocket) => {
      const a = attachment(ws);
      return a.surface === 'host' && !a.revoked && !!a.hostKey && a.hostKey === next.hostKey;
    };
    const hosts = sockets.filter(isHost);
    const counters = sockets.filter((ws) => { const a = attachment(ws); return a.surface === 'counter' && !a.revoked; });
    if (push === 'host') {
      await Promise.all([...hosts, ...counters].map((ws) => this.push(ws, next)));
      return;
    }
    if (push === 'join' && sockets.length > IMMEDIATE_FANOUT) {
      // In a crowd a join only changes the new player's screen, the host's roster and any
      // counter screens; the other phones hear about the new toast through soft updates.
      const targets = new Set<WebSocket>([...hosts, ...counters]);
      if (actor) targets.add(actor);
      await Promise.all([...targets].map((ws) => this.push(ws, next)));
      return;
    }
    this.fullPushing++;
    try {
      // The host's board must land before the crowd's screens update, so a host click always
      // carries the phase the room is actually on.
      await Promise.all(hosts.map((ws) => this.push(ws, next)));
      await Promise.all(sockets.filter((ws) => !isHost(ws)).map((ws) => this.push(ws, next)));
    } finally {
      this.fullPushing--;
    }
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
    if (this.ctx.getWebSockets().length > IMMEDIATE_FANOUT) {
      // A crowd votes in a burst: persist the last vote of the burst instead of every one.
      this.queuePersist();
    } else {
      await this.ctx.storage.put('state', next);
    }
    await this.push(voter, next);
    if (this.viewTimer) return;
    this.viewTimer = true;
    setTimeout(() => { void this.fanOut(); }, VOTE_FAN_MS);
  }

  /** Write the latest state shortly, coalescing a burst of crowd votes into one storage put. */
  private queuePersist() {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      const s = this.state;
      if (s) void this.ctx.storage.put('state', s).catch(() => { this.queuePersist(); });
    }, 50);
  }

  private async fanOut() {
    this.viewTimer = false;
    const s = this.state;
    if (!s) return;
    // A vote burst only changes the host's live count; each voter already got their own view.
    // Phones see the answers and the tally together at the reveal, so pushing them every vote
    // was pure cost in a crowd.
    const hosts = this.ctx.getWebSockets().filter((ws) => {
      const a = attachment(ws);
      return a.surface === 'host' && !a.revoked && !!a.hostKey && a.hostKey === s.hostKey;
    });
    await Promise.all(hosts.map((ws) => this.push(ws, s)));
  }

  // Walking and emoting change the room many times a second. The rules run at once, but the screens
  // hear about it at most every SOFT_MS, and only as the small town fragment, and the stored copy
  // is refreshed every few seconds instead of on every step.
  private dirty = false;
  /** What each screen was last sent in a soft update, so an unchanged view is not sent again. */
  private lastSent = new WeakMap<WebSocket, string>();
  /** When each screen last got an error, so a noisy client cannot flood itself. */
  private lastError = new WeakMap<WebSocket, number>();
  private lastErrorText = new WeakMap<WebSocket, { text: string; at: number }>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;
  private fullPushing = 0;
  private lastPut = 0;

  private async saveSoft(next: RoomState) {
    this.state = next;
    this.dirty = true;
    if (this.flushing) return;
    this.flushing = true;
    // Past sixty sockets a slightly slower tick keeps the one Durable Object responsive.
    const delay = this.ctx.getWebSockets().length > 60 ? 160 : SOFT_MS;
    setTimeout(() => { void this.flush(); }, delay);
  }

  private async flush() {
    this.flushing = false;
    const state = this.state;
    if (!state || !this.dirty) return;
    if (this.fullPushing > 0) {
      // A full screen is on its way to everyone; do not let a soft frame carry the new phase
      // to the phones before the host has its board.
      this.flushing = true;
      setTimeout(() => { void this.flush(); }, 20);
      return;
    }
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
        ws.send(body);
        // Mark it sent only after the send succeeded, so a send that throws is retried next tick
        // instead of leaving that screen stuck on an old view.
        this.lastSent.set(ws, key);
      } catch {
        // A socket that just closed is skipped.
      }
    }
  }

  /** The town vote closed or the host grace window ended. */
  override async alarm() {
    const s = await this.existing();
    if (!s) return;
    const now = Date.now();
    let next = s;
    // A test or a slightly early wake can call alarm before the clock; only skip the town vote when
    // the alarm is actually for an earlier host-election deadline.
    const townDue = next.townEndsAt !== null
      && (next.electionDueAt == null || next.electionDueAt >= next.townEndsAt || now >= next.townEndsAt);
    if (townDue) {
      try {
        next = closeTown(next, Math.max(now, next.townEndsAt!));
      } catch {
        // The vote was closed some other way first, or could not start a game: clear the
        // expired deadline so the alarm cannot retry forever.
        next = { ...next, townEndsAt: null };
      }
    }
    if (next.electionDueAt != null && !next.election && now >= next.electionDueAt) {
      if (this.hostHere(next) || !Object.values(next.players).some((p) => p.online)) next = closeElection(next);
      else next = openElection(next, now);
    }
    if (next.election && now >= next.election.endsAt) {
      const hadHost = this.hostHere(next);
      next = closeElection(next);
      // No majority: close the dialog so nobody is blocked, then try again after the grace window.
      if (!hadHost && Object.values(next.players).some((p) => p.online)) next = scheduleElection(next, now + this.graceMs());
    }
    if (next.autoAdvance !== false && next.phaseEndsAt != null && now >= next.phaseEndsAt) {
      next = autoAdvance(next, now);
    }
    if (next !== s) await this.save(next);
    else await this.syncAlarm(next);
  }

  /** The old host screens are cut loose, the winner gets a fresh key on their phone, and the room can vote again if nobody opens the host screen. */
  private async handOverTo(next: RoomState, winner: string) {
    const key = crypto.randomUUID();
    let s = handOver(next, winner, key);
    s = scheduleElection(s, Date.now() + this.graceMs());
    for (const other of this.ctx.getWebSockets()) {
      const oa = attachment(other);
      if (oa.surface !== 'host') continue;
      other.serializeAttachment({ ...oa, revoked: true } satisfies Attachment);
      try { other.close(4002, 'handed over'); } catch { /* Already closing. */ }
    }
    await this.save(s);
    for (const other of this.ctx.getWebSockets()) {
      const oa = attachment(other);
      if (oa.surface === 'play' && oa.playerId === winner && !oa.revoked) {
        try { other.send(hostPromoUpdate(s.code, key)); } catch { /* A closing socket is skipped. */ }
      }
    }
    if (!this.hostHere(s)) this.tellPhones(true);
  }

  /** One token bucket per socket, in memory: a hibernated room starts every socket with a full one. */
  private readonly buckets = new Map<string, Bucket>();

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
      const initial = createRoom(code, hostKey, Date.now());
      this.state = initial;
      await this.ctx.storage.put('state', initial);
      return new Response(null, { status: 204 });
    }
    const state = await this.existing();
    if (!state) return new Response('Room not found', { status: 404 });
    const surfaceParam = url.searchParams.get('surface');
    const surface = surfaceParam === 'host' || surfaceParam === 'play' ? surfaceParam : 'counter';
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response('This room is full', { status: 503 });
    const pair = new WebSocketPair();
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(pair[1], [id]);
    pair[1].serializeAttachment({ playerId: null, surface, hostKey: null, revoked: false } satisfies Attachment);
    // A counter screen sees the room as it stands. The host waits to prove its key. A phone
    // waits for its join: sending the unseated view meant building and shipping every toast on
    // the map to every socket that connected, which stalled reconnects in a crowd.
    if (surface === 'counter') pair[1].send(await viewFor(state, surface, null));
    if (surface === 'play' && !this.hostHere(state)) {
      pair[1].send(hostAwayUpdate(true));
      // Legacy rooms may have no host key at all; the players still need a way to elect a host.
      const next = state.election ? state : scheduleElection(state, Date.now() + this.graceMs());
      if (next !== state) await this.save(next);
    }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const socketId = this.ctx.getTags(ws)[0]!;
    if (frameBytes(raw) > MAX_FRAME_BYTES) {
      try { ws.close(1009, 'Message too big'); } catch { /* Already closing. */ }
      return;
    }
    const spent = take(this.buckets.get(socketId), Date.now());
    this.buckets.set(socketId, spent.bucket);
    if (!spent.ok) {
      try { ws.close(1008, 'Too many messages'); } catch { /* Already closing. */ }
      this.buckets.delete(socketId);
      return;
    }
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
        const next = closeElection(claimHost(s, msg.key));
        ws.serializeAttachment({ ...att, hostKey: msg.key } satisfies Attachment);
        if (next !== s) await this.save(next);
        else await this.push(ws, next);
        this.tellPhones(false);
        return;
      }
      if (msg.t === 'join') {
        const pid = msg.pid ?? att.playerId ?? socketId;
        let next = join(s, { id: pid, name: msg.name, avatar: msg.avatar, seat: msg.seat }, Date.now());
        if (!this.hostHere(s) && !s.players[pid] && next.players[pid]) next = { ...next, players: { ...next.players, [pid]: { ...next.players[pid]!, late: true } } };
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
        await this.save(next, 'join', ws);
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
        const next = voteHost(s, pid, msg.candidate);
        const winner = electionWinner(next);
        if (!winner) await this.save(next);
        else await this.handOverTo(next, winner);
      }
      else if (msg.t === 'kick') await this.save(kick(s, hostActor, msg.id));
      else if (msg.t === 'town_open') await this.save(openTown(s, hostActor, Date.now(), msg.seconds ?? undefined));
      else if (msg.t === 'town_skip') await this.save(skipTown(s, hostActor));
      else if (msg.t === 'set_theme') await this.save(setRoomTheme(s, hostActor, msg.theme));
      else if (msg.t === 'start_game') {
        await this.save(startGame(s, hostActor, msg.id, { ...msg.options, gameCount: msg.game }));
      }
      else if (msg.t === 'configure_game') {
        await this.save(configureGame(s, hostActor, msg.id, msg.options));
      }
      else if (msg.t === 'set_auto') {
        await this.save(setAutoAdvance(s, hostActor, msg.on, Date.now()));
      }
      else if (msg.t === 'set_auto_reveal') {
        const next = setAutoReveal(s, hostActor, msg.on);
        await this.save(autoReveal(next, Date.now()));
      }
      else if (msg.t === 'advance') {
        const expect: AdvanceExpect = { phase: msg.phase, round: msg.round, serial: msg.serial };
        await this.save(advanceGame(s, hostActor, expect, Date.now()));
      } else if (msg.t === 'act') {
        const at = Date.now();
        const next = actGame(s, pid, msg.action, at);
        const revealed = autoReveal(next, at);
        const phaseChanged = revealed.phase !== s.phase || revealed.game !== s.game;
        if (revealed !== next || phaseChanged) await this.save(revealed);
        else await this.saveVote(revealed, ws);
      } else if (msg.t === 'set_watching') {
        const next = setWatching(s, pid, msg.on);
        const revealed = autoReveal(next, Date.now());
        await this.save(revealed);
      } else if (msg.t === 'podium_open') {
        await this.save(openPodium(s, hostActor));
      } else if (msg.t === 'podium_close') {
        await this.save(closePodium(s, hostActor));
      } else if (msg.t === 'reset_session') {
        await this.save(resetSession(s, hostActor));
      }
    } catch (e) {
      // The player sees why; the room carries on.
      const text = e instanceof RoomError ? e.message : 'That did not work. Try again.';
      const at = Date.now();
      const prev = this.lastErrorText.get(ws);
      // A different explanation always reaches the player; the same one is collapsed for two seconds.
      const repeat = prev?.text === text && at - prev.at < ERROR_REPEAT_MS;
      if (!repeat) {
        this.lastError.set(ws, at);
        this.lastErrorText.set(ws, { text, at });
        ws.send(errorUpdate(text));
      }
    }
  }

  override async webSocketClose(ws: WebSocket) {
    const att = attachment(ws);
    const s = await this.existing();
    if (!s) return;
    let next = s;
    if (att.surface === 'host' && att.hostKey && !att.revoked && !this.hostHere(s, ws)) {
      this.tellPhones(true);
      next = scheduleElection(next, Date.now() + this.graceMs());
    }
    if (att.playerId && !att.revoked) {
      const pid = att.playerId;
      // A refreshed page opens its new socket before the old one closes: stay online if any
      // other socket still carries this player id.
      const stillHere = this.ctx.getWebSockets().some((other) => other !== ws && attachment(other).playerId === pid);
      if (!stillHere) {
        next = disconnect(next, pid);
        // If the departed player was the last one yet to vote, the reveal can now happen.
        const revealed = autoReveal(next, Date.now());
        if (revealed !== next) next = revealed;
        if (next.election) {
          const winner = electionWinner(next);
          if (winner) { await this.handOverTo(next, winner); return; }
        }
      }
    }
    if (next !== s) await this.save(next);
  }
}

export const isGame = (g: string): g is GameId => (GAMES as readonly string[]).includes(g);
