// The room's state and the shared engine rules. Pure: no I/O, no clock, no randomness of its
// own. Game-specific rules live in src/modules/* and are reached through one registry; this file
// owns seats, the town, votes, host election, phase timers and the lifecycle around a game.

import { RoomError } from './errors.ts';
export { RoomError };
import {
  PHASE_SECONDS, VALID_HOST_KEY, isHost, requireHost, playerOf, ownValue,
  timedPhase, withDeadline, spawnPoint, hashOf,
} from './helpers.ts';
import { roomIdForGame } from './rooms.ts';
import TOWN_MAP from './town-map.json';
import { CHRISTMAS_TAKES, HALLOWEEN_TAKES, HOT_TAKES } from './hot-takes.ts';
import { MODULES, PLAYABLE, moduleFor, moduleOf } from './modules/index.ts';
import { hotTakesModule, ROUND_RANGE, scoreHotTakes } from './modules/hot-takes.ts';
import { triviaModule, TRIVIA_ROUND_RANGE, TRIVIA_DEFAULT_ROUNDS, scoreTrivia } from './modules/trivia.ts';
import { estimateModule, ESTIMATE_ROUND_RANGE, ESTIMATE_DEFAULT_ROUNDS, scoreEstimate } from './modules/estimate.ts';
import { categoryClashModule, CATEGORY_CLASH_ROUND_RANGE, CATEGORY_CLASH_DEFAULT_ROUNDS, scoreCategoryClash } from './modules/category-clash.ts';
import { stackTraceModule, STACK_TRACE_ROUND_RANGE, STACK_TRACE_DEFAULT_ROUNDS, scoreStackTrace } from './modules/stack-trace.ts';
import type { AdvanceExpect, ConfigureOptions, GameOptions, PlayerAction } from './game-module.ts';

export { PLAYABLE };
export * from './state-types.ts';
import { DEFAULT_AVATAR, GAMES, type GameId, type VoteRing, RINGS, WORLD, BLOCKS, AVATAR_BASES, AVATAR_HAT_BASES, AVATAR_HATS, TOWN_SECONDS, MAX_STEP, EMOTES, type Emote, cleanAvatar, MAX_NAME, MAX_TAKE, MAX_PLAYERS, CLASSIC_ROUNDS, type Player, type ArenaBody, type Bump, type Phase, type HotTakesMode, type RoomTheme, THEMES, THEME_LABELS, SEASON_BY_MONTH, defaultThemeForDate, type Vote, type HotTakesTake, type HotTakesResult, type HotTakesGame, type TriviaGame, type TriviaResult, type EstimateGame, type EstimateResult, type CategoryClashClueState, type CategoryClashAnswer, type CategoryClashResult, type CategoryClashGame, type StackTraceGame, type StackTraceResult, type TriviaQuestion, type EstimateQuestion, type StackQuestion, type SessionGame, type RoomState, type Election, type HostActor } from './state-types.ts';

export function createRoom(code: string, hostKey: string | null = null, now?: number): RoomState {
  return {
    code, theme: now === undefined ? 'oven' : defaultThemeForDate(now), hostId: null, hostKey, gameCount: 0, players: {}, phase: 'town', game: null,
    gameStates: {}, roomId: 'bakery',
    counter: 0, lastBump: null, hotTakes: null, trivia: null, estimate: null, townEndsAt: null, electionDueAt: null,
    autoAdvance: true, phaseEndsAt: null, autoReveal: false,
    sessionGames: [], podiumOpen: false,
  };
}

export type StoredPlayer = Omit<Player, 'score' | 'online'> & Partial<Pick<Player, 'score' | 'online'>>;
type StoredHotTakes = Omit<HotTakesGame, 'serial'> & { serial?: number };

export type StoredRoom = Omit<RoomState, 'counter' | 'lastBump' | 'players' | 'phase' | 'hotTakes' | 'hostKey' | 'gameCount' | 'theme' | 'townEndsAt' | 'election'> & {
  townEndsAt?: number | null;
  theme?: RoomTheme;
  counter?: number;
  lastBump?: Bump | null;
  phase?: Phase | 'playing';
  hotTakes?: StoredHotTakes | null;
  hostKey?: string | null;
  gameCount?: number;
  election?: (Omit<Election, 'endsAt'> & { endsAt?: number }) | null;
  players: Record<string, StoredPlayer>;
};

export function hydrate(stored: StoredRoom): RoomState {
  const players: Record<string, Player> = Object.fromEntries(
    Object.entries(stored.players).map(([id, p]) => [id, { ...p, score: p.score ?? 0, online: p.online ?? true }]),
  );
  const phase: Phase = stored.phase === 'playing' ? 'lobby' : (stored.phase ?? 'town');
  const gameCount = stored.gameCount ?? 0;
  const hotTakes = stored.hotTakes
    ? { ...stored.hotTakes, serial: stored.hotTakes.serial ?? Math.max(gameCount, 1) }
    : null;
  const election = stored.election
    ? { ...stored.election, endsAt: stored.election.endsAt ?? stored.election.since + ELECTION_SECONDS * 1000 }
    : stored.election;
  const gameStates: Record<string, unknown> = { ...(stored.gameStates ?? {}) };
  if (hotTakes && gameStates['hot-takes'] === undefined) gameStates['hot-takes'] = hotTakes;
  if (stored.trivia && gameStates.trivia === undefined) gameStates.trivia = stored.trivia;
  if (stored.estimate && gameStates['estimate-it'] === undefined) gameStates['estimate-it'] = stored.estimate;
  return {
    ...stored,
    theme: stored.theme ?? 'oven',
    hostKey: stored.hostKey ?? null,
    gameCount: Math.max(gameCount, hotTakes?.serial ?? 0),
    players,
    phase,
    gameStates,
    roomId: stored.roomId ?? 'bakery',
    counter: stored.counter ?? 0,
    lastBump: stored.lastBump ?? null,
    hotTakes: (gameStates['hot-takes'] as HotTakesGame | undefined) ?? null,
    trivia: (gameStates.trivia as TriviaGame | undefined) ?? null,
    estimate: (gameStates['estimate-it'] as EstimateGame | undefined) ?? null,
    townEndsAt: stored.townEndsAt ?? null,
    electionDueAt: stored.electionDueAt ?? null,
    election,
    autoAdvance: stored.autoAdvance ?? true,
    phaseEndsAt: stored.phaseEndsAt ?? null,
    autoReveal: stored.autoReveal ?? false,
    sessionGames: stored.sessionGames ?? [],
    podiumOpen: stored.podiumOpen ?? false,
  };
}

export { playerOf, ownValue };

/** The M0 spike counter: any joined player raises it by one per request. */
export function bump(state: RoomState, id: string, now: number): RoomState {
  if (!playerOf(state, id)) throw new RoomError('no-such-player', 'Join the room before bumping the counter.');
  return { ...state, counter: state.counter + 1, lastBump: { playerId: id, at: now } };
}

const CODE_LETTERS = 'BCDFGHJKMNPQRSTVWXZ';
export function makeRoomCode(rand: () => number): string {
  let out = '';
  for (let i = 0; i < 4; i++) out += CODE_LETTERS[Math.floor(rand() * CODE_LETTERS.length)];
  return out;
}

export function join(state: RoomState, p: { id: string; name: string; avatar: string; seat?: string }, now: number): RoomState {
  const name = p.name.trim().slice(0, MAX_NAME);
  if (!name) throw new RoomError('name-empty', 'Pick a name first.');
  const prev = playerOf(state, p.id);
  const held = state.seats?.[p.id];
  if (prev && (!p.seat || held !== p.seat)) throw new RoomError('seat-taken', 'That seat belongs to someone else.');
  const others = Object.values(state.players).filter((o) => o.id !== p.id);
  if (others.some((o) => o.name.toLowerCase() === name.toLowerCase())) {
    throw new RoomError('name-taken', `${name} is already here. Try another name.`);
  }
  if (!prev && others.length >= MAX_PLAYERS) throw new RoomError('room-full', 'This room is full.');
  const watching = !prev && state.phase !== 'town' && state.phase !== 'lobby';
  const player: Player = prev
    ? { ...prev, name, avatar: cleanAvatar(p.avatar), online: true }
    : { id: p.id, name, avatar: cleanAvatar(p.avatar), ...spawnPoint(p.id), joinedAt: now, score: 0, online: true, ...(watching ? { watching: true } : {}) };
  const seats = p.seat && !held ? { ...state.seats, [p.id]: p.seat } : state.seats;
  return { ...state, hostId: state.hostId ?? p.id, players: { ...state.players, [p.id]: player }, ...(seats ? { seats } : {}) };
}

export function leave(state: RoomState, id: string): RoomState {
  if (!playerOf(state, id)) return state;
  const { [id]: _gone, ...players } = state.players;
  const { [id]: _seat, ...seats } = state.seats ?? {};
  const hostId = state.hostId === id
    ? (Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null)
    : state.hostId;
  return { ...state, players, seats, hostId };
}

export function disconnect(state: RoomState, id: string): RoomState {
  const p = playerOf(state, id);
  if (!p || !p.online) return state;
  return { ...state, players: { ...state.players, [id]: { ...p, online: false } } };
}

export function move(state: RoomState, id: string, x: number, y: number): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before walking around.');
  if (state.phase !== 'town') throw new RoomError('not-in-town', 'A game is running.');
  const cx = Math.min(Math.max(x, 0), WORLD.w), cy = Math.min(Math.max(y, 0), WORLD.h);
  return { ...state, players: { ...state.players, [id]: { ...p, x: cx, y: cy } } };
}

export function blocked(x: number, y: number): boolean {
  return BLOCKS.some(([x1, y1, x2, y2]) => x > x1 && x < x2 && y > y1 && y < y2);
}

export function walk(state: RoomState, id: string, x: number, y: number): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before walking around.');
  if (state.phase !== 'town') throw new RoomError('not-in-town', 'A game is running.');
  let tx = Math.min(Math.max(x, 0), WORLD.w), ty = Math.min(Math.max(y, 0), WORLD.h);
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d > MAX_STEP) { tx = p.x + (dx * MAX_STEP) / d; ty = p.y + (dy * MAX_STEP) / d; }
  let nx = tx, ny = ty;
  if (!blocked(p.x, p.y) && blocked(tx, ty)) {
    if (!blocked(tx, p.y)) { nx = tx; ny = p.y; }
    else if (!blocked(p.x, ty)) { nx = p.x; ny = ty; }
    else { nx = p.x; ny = p.y; }
  }
  if (nx === p.x && ny === p.y) return state;
  return { ...state, players: { ...state.players, [id]: { ...p, x: nx, y: ny } } };
}

export function jumpTo(state: RoomState, id: string, game: GameId): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before walking around.');
  if (state.phase !== 'town') throw new RoomError('not-in-town', 'A game is running.');
  const ring = RINGS.find((r) => r.game === game);
  if (!ring) throw new RoomError('no-game', 'There is no building for that game.');
  const h = hashOf(id), a = (h % 360) * (Math.PI / 180), k = 0.15 + ((h >>> 9) % 55) / 100;
  const x = ring.x + Math.cos(a) * ring.rx * k, y = ring.y + Math.sin(a) * ring.ry * k;
  return { ...state, players: { ...state.players, [id]: { ...p, x, y } } };
}

export function emote(state: RoomState, id: string, kind: Emote, now: number): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before waving.');
  if (!EMOTES.includes(kind)) throw new RoomError('stale', 'That is not an emote.');
  if (p.emote && now - p.emote.at < 900) return state;
  return { ...state, players: { ...state.players, [id]: { ...p, emote: { kind, at: now } } } };
}

export function inRing(r: VoteRing, x: number, y: number): boolean {
  const dx = (x - r.x) / r.rx, dy = (y - r.y) / r.ry;
  return dx * dx + dy * dy <= 1;
}

export function tally(state: RoomState, only?: readonly GameId[]): Map<GameId, string[]> {
  const out = new Map<GameId, string[]>();
  for (const p of Object.values(state.players)) {
    if (!p.online) continue;
    const ring = RINGS.find((r) => inRing(r, p.x, p.y) && (!only || only.includes(r.game)));
    if (ring) out.set(ring.game, [...(out.get(ring.game) ?? []), p.id]);
  }
  return out;
}

export function leader(state: RoomState, only?: readonly GameId[]): { game: GameId; count: number; total: number } | null {
  const t = tally(state, only);
  let best: { game: GameId; count: number } | null = null;
  for (const game of GAMES) {
    const count = t.get(game)?.length ?? 0;
    if (count > 0 && (!best || count > best.count)) best = { game, count };
  }
  return best && { ...best, total: Object.values(state.players).filter((p) => p.online).length };
}

export function startNextGame(state: RoomState, hostPick: GameId): RoomState {
  const lead = leader(state);
  return { ...state, phase: 'lobby', game: lead?.game ?? hostPick };
}

export function openTown(state: RoomState, actor: HostActor, now: number, seconds = TOWN_SECONDS): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'A game is already running.');
  if (state.townEndsAt !== null) throw new RoomError('wrong-phase', 'The vote is already open.');
  if (!Object.values(state.players).some((p) => p.online)) throw new RoomError('no-such-player', 'Someone has to join before a vote can open.');
  if (!Number.isFinite(seconds) || seconds < 5 || seconds > 300) throw new RoomError('wrong-phase', 'A vote runs between 5 and 300 seconds.');
  return { ...state, townEndsAt: now + seconds * 1000 };
}

function withGameRoom(state: RoomState): RoomState {
  return { ...state, roomId: state.game ? roomIdForGame(state.game) : 'bakery' };
}

/** The leading playable game starts, or Hot Takes when nobody stood in a circle. */
function finishTown(state: RoomState): RoomState {
  const game = leader(state, PLAYABLE)?.game ?? 'hot-takes';
  const closed = { ...state, townEndsAt: null, phase: 'town' as const, game: null };
  const mod = moduleFor(game) ?? moduleFor('hot-takes')!;
  try {
    return withGameRoom(mod.launch(closed, {}));
  } catch (error) {
    if (!(error instanceof RoomError)) throw error;
    try {
      return withGameRoom(moduleFor('hot-takes')!.launch(closed, {}));
    } catch {
      return closed;
    }
  }
}

export function closeTown(state: RoomState, now: number): RoomState {
  if (state.phase !== 'town' || state.townEndsAt === null) throw new RoomError('stale', 'No town vote is open.');
  if (now < state.townEndsAt) throw new RoomError('stale', 'The vote is still open.');
  return finishTown(state);
}

export function skipTown(state: RoomState, actor: HostActor): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town' || state.townEndsAt === null) throw new RoomError('wrong-phase', 'No town vote is open.');
  return finishTown(state);
}

export function claimHost(state: RoomState, key: string): RoomState {
  if (!VALID_HOST_KEY.test(key)) throw new RoomError('not-host', 'That host key is not valid.');
  if (state.hostKey === null || state.hostKey !== key) {
    throw new RoomError('not-host', 'This host screen does not control this room.');
  }
  return state;
}

export const HOST_GRACE_MS = 20_000;
export { PHASE_SECONDS };

/** Give an older stored room a fresh phase deadline when it was saved in a timed phase. */
export function resumeTimers(state: RoomState, now: number): RoomState {
  if (state.phaseEndsAt != null || !timedPhase(state)) return state;
  return withDeadline(state, now);
}

export function setAutoAdvance(state: RoomState, actor: HostActor, on: boolean, now?: number): RoomState {
  requireHost(state, actor);
  const next = { ...state, autoAdvance: on };
  if (!on) return { ...next, phaseEndsAt: null };
  return withDeadline(next, now);
}

/** Whether every online player who may answer the current phase has answered it. */
export function allAnswered(state: RoomState): boolean {
  return moduleOf(state)?.allAnswered?.(state) ?? false;
}

export function setAutoReveal(state: RoomState, actor: HostActor, on: boolean): RoomState {
  requireHost(state, actor);
  return { ...state, autoReveal: on };
}

/** The last eligible vote arrived and the host turned auto-reveal on: move to the reveal. */
export function autoReveal(state: RoomState, now?: number): RoomState {
  if (state.autoReveal !== true || state.phase !== 'answer' || !allAnswered(state)) return state;
  const mod = moduleOf(state);
  if (!mod) return state;
  try {
    return mod.step(state, now);
  } catch {
    return state;
  }
}

/** The phase clock ran out: move the game on as the host's button would. Pure and clockless. */
export function autoAdvance(state: RoomState, now: number): RoomState {
  if (state.autoAdvance === false || state.phaseEndsAt == null || now < state.phaseEndsAt) return state;
  if (state.phase === 'town' || state.phase === 'lobby') return { ...state, phaseEndsAt: null };
  const mod = moduleOf(state);
  if (!mod) return { ...state, phaseEndsAt: null };
  try {
    return mod.step(state, now);
  } catch {
    return { ...state, phaseEndsAt: null };
  }
}

export const ELECTION_SECONDS = 45;

export function openElection(state: RoomState, now: number): RoomState {
  if (state.election) return state;
  if (!Object.values(state.players).some((p) => p.online)) return state;
  return { ...state, election: { since: now, votes: {}, endsAt: now + ELECTION_SECONDS * 1000 }, electionDueAt: null };
}

export function scheduleElection(state: RoomState, at: number): RoomState {
  if (state.election) return state;
  if (state.electionDueAt != null && state.electionDueAt <= at) return state;
  return { ...state, electionDueAt: at };
}

export function closeElection(state: RoomState): RoomState {
  return state.election || state.electionDueAt ? { ...state, election: null, electionDueAt: null } : state;
}

export function voteHost(state: RoomState, voterId: string, candidateId: string): RoomState {
  if (!state.election) throw new RoomError('no-election', 'No host vote is open.');
  const voter = playerOf(state, voterId);
  if (!voter?.online) throw new RoomError('no-such-player', 'Join the room first.');
  const candidate = playerOf(state, candidateId);
  if (!candidate?.online) throw new RoomError('bad-vote', 'That player is not here.');
  return { ...state, election: { ...state.election, votes: { ...state.election.votes, [voterId]: candidateId } } };
}

export function electionTally(state: RoomState): { counts: Record<string, number>; online: number } {
  const online = Object.values(state.players).filter((p) => p.online).length;
  const counts: Record<string, number> = {};
  for (const [voter, cand] of Object.entries(state.election?.votes ?? {})) {
    if (playerOf(state, voter)?.online && playerOf(state, cand)?.online) counts[cand] = (counts[cand] ?? 0) + 1;
  }
  return { counts, online };
}

export function electionWinner(state: RoomState): string | null {
  const { counts, online } = electionTally(state);
  for (const [id, n] of Object.entries(counts)) if (n * 2 > online) return id;
  return null;
}

export function handOver(state: RoomState, winnerId: string, newKey: string): RoomState {
  if (!VALID_HOST_KEY.test(newKey)) throw new RoomError('not-host', 'That host key is not valid.');
  if (!playerOf(state, winnerId)) throw new RoomError('no-such-player', 'That player is not in the room.');
  return { ...state, hostKey: newKey, hostId: winnerId, election: null, electionDueAt: null };
}

export function kick(state: RoomState, actor: HostActor, id: string): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town' && state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'Remove a disconnected player in town or in the lobby.');
  }
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'That player is not in the room.');
  if (p.online) throw new RoomError('wrong-phase', 'That player is still connected.');
  const { [id]: _gone, ...players } = state.players;
  const { [id]: _seat, ...seats } = state.seats ?? {};
  const hostId = state.hostId === id
    ? (Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null)
    : state.hostId;
  const election = state.election
    ? {
        ...state.election,
        votes: Object.fromEntries(Object.entries(state.election.votes).filter(([voter, candidate]) => voter !== id && candidate !== id)),
      }
    : state.election;
  return { ...state, players, seats, hostId, ...(election !== undefined ? { election } : {}) };
}

export { isHost, requireHost };

export function setRoomTheme(state: RoomState, actor: HostActor, theme: RoomTheme): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'Change the theme between games.');
  return { ...state, theme };
}

/** Host starts a Hot Takes game. Classic deals bundled takes; Split Decision authors rotate. */
export function startHotTakes(
  state: RoomState,
  actor: HostActor,
  mode: HotTakesMode,
  options: GameOptions = {},
): RoomState {
  return withGameRoom(hotTakesModule.start(state, actor, { ...options, mode }) as RoomState);
}
export { ROUND_RANGE };

export function configureHotTakes(
  state: RoomState,
  actor: HostActor,
  options: ConfigureOptions,
): RoomState {
  return hotTakesModule.configure(state, actor, options) as RoomState;
}

export function advanceHotTakes(
  state: RoomState,
  actor: HostActor,
  expect?: AdvanceExpect,
  now?: number,
): RoomState {
  return hotTakesModule.advance(state, actor, expect, now) as RoomState;
}

export function submitTake(
  state: RoomState,
  id: string,
  text: string,
  expect?: { round: number; serial?: number },
  now?: number,
): RoomState {
  return hotTakesModule.act!(state, id, { action: 'take', text, round: expect?.round, serial: expect?.serial }, now) as RoomState;
}

export function voteHotTakes(
  state: RoomState,
  id: string,
  choice: Vote,
  expect?: { round: number; serial?: number },
): RoomState {
  return hotTakesModule.act!(state, id, { action: 'vote', choice, round: expect?.round, serial: expect?.serial }, undefined) as RoomState;
}
export { scoreHotTakes };

export function startTrivia(
  state: RoomState,
  actor: HostActor,
  options: GameOptions = {},
): RoomState {
  return withGameRoom(triviaModule.start(state, actor, options) as RoomState);
}

export function configureTrivia(state: RoomState, actor: HostActor, options: ConfigureOptions): RoomState {
  return triviaModule.configure(state, actor, options) as RoomState;
}

export function advanceTrivia(
  state: RoomState,
  actor: HostActor,
  expect?: AdvanceExpect,
  now?: number,
): RoomState {
  return triviaModule.advance(state, actor, expect, now) as RoomState;
}

export function answerTrivia(
  state: RoomState,
  id: string,
  choice: number,
  expect?: { round: number; serial?: number },
): RoomState {
  return triviaModule.act!(state, id, { action: 'answer', choice, round: expect?.round, serial: expect?.serial }, undefined) as RoomState;
}
export { scoreTrivia, TRIVIA_ROUND_RANGE, TRIVIA_DEFAULT_ROUNDS };

export function startEstimate(
  state: RoomState,
  actor: HostActor,
  options: GameOptions = {},
): RoomState {
  return withGameRoom(estimateModule.start(state, actor, options) as RoomState);
}

export function configureEstimate(state: RoomState, actor: HostActor, options: ConfigureOptions): RoomState {
  return estimateModule.configure(state, actor, options) as RoomState;
}

export function advanceEstimate(
  state: RoomState,
  actor: HostActor,
  expect?: AdvanceExpect,
  now?: number,
): RoomState {
  return estimateModule.advance(state, actor, expect, now) as RoomState;
}

export function submitEstimate(
  state: RoomState,
  id: string,
  value: number,
  expect?: { round: number; serial?: number },
): RoomState {
  return estimateModule.act!(state, id, { action: 'estimate', value, round: expect?.round, serial: expect?.serial }, undefined) as RoomState;
}
export { scoreEstimate, ESTIMATE_ROUND_RANGE, ESTIMATE_DEFAULT_ROUNDS };

export function startCategoryClash(state: RoomState, actor: HostActor, options: GameOptions = {}): RoomState {
  return withGameRoom(categoryClashModule.start(state, actor, options) as RoomState);
}

export function configureCategoryClash(state: RoomState, actor: HostActor, options: ConfigureOptions): RoomState {
  return categoryClashModule.configure(state, actor, options) as RoomState;
}

export function advanceCategoryClash(state: RoomState, actor: HostActor, expect?: AdvanceExpect, now?: number): RoomState {
  return categoryClashModule.advance(state, actor, expect, now) as RoomState;
}

export function answerCategoryClash(
  state: RoomState,
  id: string,
  text: string,
  expect?: { round: number; serial?: number; wager?: number },
  now?: number,
): RoomState {
  return categoryClashModule.act!(state, id, { action: 'answer', text, value: expect?.wager, round: expect?.round, serial: expect?.serial }, now) as RoomState;
}

export { scoreCategoryClash, CATEGORY_CLASH_ROUND_RANGE, CATEGORY_CLASH_DEFAULT_ROUNDS };

export function startStackTrace(state: RoomState, actor: HostActor, options: GameOptions = {}): RoomState {
  return withGameRoom(stackTraceModule.start(state, actor, options) as RoomState);
}

export function configureStackTrace(state: RoomState, actor: HostActor, options: ConfigureOptions): RoomState {
  return stackTraceModule.configure(state, actor, options) as RoomState;
}

export function advanceStackTrace(state: RoomState, actor: HostActor, expect?: AdvanceExpect, now?: number): RoomState {
  return stackTraceModule.advance(state, actor, expect, now) as RoomState;
}

export function answerStackTrace(
  state: RoomState,
  id: string,
  choice: number,
  expect?: { round: number; serial?: number },
): RoomState {
  return stackTraceModule.act!(state, id, { action: 'answer', choice, round: expect?.round, serial: expect?.serial }, undefined) as RoomState;
}

export { scoreStackTrace, STACK_TRACE_ROUND_RANGE, STACK_TRACE_DEFAULT_ROUNDS };

// ---- Generic engine dispatch: the socket and the UI call these rather than a game-specific branch.

export function startGame(state: RoomState, actor: HostActor, id: GameId, options: GameOptions = {}): RoomState {
  const mod = moduleFor(id);
  if (!mod) throw new RoomError('no-game', 'That game is not ready to play yet.');
  return withGameRoom(mod.start(state, actor, options));
}

export function configureGame(state: RoomState, actor: HostActor, id: GameId, options: ConfigureOptions = {}): RoomState {
  const mod = moduleFor(id);
  if (!mod) throw new RoomError('no-game', 'That game is not ready to play yet.');
  return mod.configure(state, actor, options);
}

export function advanceGame(state: RoomState, actor: HostActor, expect: AdvanceExpect | undefined, now: number | undefined): RoomState {
  const mod = moduleOf(state);
  if (!mod) throw new RoomError('no-game', 'No game is running.');
  return mod.advance(state, actor, expect, now);
}

export function actGame(state: RoomState, id: string, action: PlayerAction, now: number | undefined): RoomState {
  const mod = moduleOf(state);
  if (!mod?.act) throw new RoomError('no-game', 'No game is running.');
  return mod.act(state, id, action, now);
}

/** A phone chooses to sit out the current game as an audience member, or join back in. */
export function setWatching(state: RoomState, id: string, watching: boolean): RoomState {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before watching.');
  if (state.phase === 'town') throw new RoomError('wrong-phase', 'There is no game to watch right now.');
  return { ...state, players: { ...state.players, [id]: { ...p, watching } } };
}

/** Host shows tonight's podium between games. */
export function openPodium(state: RoomState, actor: HostActor): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'Show the podium between games.');
  if (!(state.sessionGames?.length)) throw new RoomError('wrong-phase', 'No games have finished yet.');
  return { ...state, podiumOpen: true, townEndsAt: null };
}

export function closePodium(state: RoomState, actor: HostActor): RoomState {
  requireHost(state, actor);
  return { ...state, podiumOpen: false };
}

/** Host starts a fresh session: scores reset to zero and tonight's game log clears. */
export function resetSession(state: RoomState, actor: HostActor): RoomState {
  requireHost(state, actor);
  if (state.phase !== 'town') throw new RoomError('wrong-phase', 'Start a new session between games.');
  const players = Object.fromEntries(Object.entries(state.players).map(([id, p]) => [id, { ...p, score: 0 }]));
  return { ...state, players, sessionGames: [], podiumOpen: false, townEndsAt: null };
}
