// Small pure helpers shared by the engine and game modules. Pure: no I/O, no clock, no random.

import { RoomError } from './errors.ts';
import { clearGames } from './game-state.ts';
import type { GameId, HostActor, Player, RoomState, SessionGame } from './state-types.ts';

export const VALID_HOST_KEY = /^[A-Za-z0-9_-]{16,64}$/;

/** How long a phase may sit before the room moves it on when auto-advance is on. */
export const PHASE_SECONDS = { prompt: 60, answer: 90, reveal: 30, score: 60 } as const;
/** Picking one of a few options takes less time than typing an answer. A trace has to be read first. */
export const CHOICE_ANSWER_SECONDS: Partial<Record<GameId, number>> = { 'hot-takes': 30, trivia: 30, 'stack-trace': 45 };

/** Up to 50 points for a right answer, falling to nothing by the end of the answer clock. */
export function speedBonus(openedAt: number | undefined, answeredAt: number | undefined, windowSeconds: number): number {
  if (openedAt === undefined || answeredAt === undefined) return 0;
  return Math.round(50 * Math.min(1, Math.max(0, 1 - (answeredAt - openedAt) / (windowSeconds * 1000))));
}

/** The clock for the phase this room is in, or undefined for a phase without one. */
export function phaseSeconds(state: RoomState): number | undefined {
  if (state.phase === 'answer' && state.game) return CHOICE_ANSWER_SECONDS[state.game] ?? PHASE_SECONDS.answer;
  return PHASE_SECONDS[state.phase as keyof typeof PHASE_SECONDS];
}

export function timedPhase(state: RoomState): boolean {
  if (state.autoAdvance === false) return false;
  if (state.phase === 'town' || state.phase === 'lobby') return false;
  return state.phase === 'prompt' || state.phase === 'answer' || state.phase === 'reveal' || state.phase === 'score';
}

/** Stamp a phase timer on a game state that has just entered a new phase, or clear it. */
export function withDeadline(state: RoomState, now?: number): RoomState {
  if (now === undefined || !timedPhase(state)) return state.phaseEndsAt == null ? state : { ...state, phaseEndsAt: null };
  return { ...state, phaseEndsAt: now + phaseSeconds(state)! * 1000 };
}

export function isHost(state: RoomState, actor: HostActor): boolean {
  return VALID_HOST_KEY.test(actor.hostKey) && state.hostKey === actor.hostKey;
}

export function requireHost(state: RoomState, actor: HostActor) {
  if (!isHost(state, actor)) throw new RoomError('not-host', 'Only the host can do that.');
}

/** Own-property lookup only: ids like constructor or toString are never players. */
export function playerOf(state: RoomState, id: string): Player | undefined {
  return Object.hasOwn(state.players, id) ? state.players[id] : undefined;
}

/** Own-property lookup for keyed maps such as votes and round points. */
export function ownValue<T>(map: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(Math.max(n, lo), hi);
}

export function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const SPAWN = { x: 1100, y: 1060 }; // the path south of the fountain, clear of every vote circle

/** Where a toast appears: on the path, spread by seat so two toasts never stand on the same spot. */
export function spawnPoint(id: string): { x: number; y: number } {
  const h = hashOf(id);
  return { x: SPAWN.x - 90 + (h % 180), y: SPAWN.y - 10 + ((h >>> 8) % 70) };
}

export function playerOrder(state: RoomState): string[] {
  return Object.values(state.players)
    .sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))
    .map((p) => p.id);
}

export function nextOnlineFrom(state: RoomState, order: string[], start: number): string | null {
  for (let offset = 0; offset < order.length; offset++) {
    const id = order[(start + offset) % order.length]!;
    if (playerOf(state, id)?.online) return id;
  }
  return null;
}

/** Back in town everyone stands on the plaza path again, spread out so toasts do not stack. */
export function respawn(players: Record<string, Player>): Record<string, Player> {
  return Object.fromEntries(Object.entries(players).map(([id, p]) => {
    return [id, { ...p, ...spawnPoint(id), emote: undefined, arena: undefined, watching: false }];
  }));
}

/** Add round points to the players that earned them; everyone else keeps their row as is. */
export function addScores(state: RoomState, points: Record<string, number>): RoomState {
  const players: Record<string, Player> = Object.fromEntries(
    Object.entries(state.players).map(([id, p]) => {
      const pts = ownValue(points, id) ?? 0;
      return [id, pts === 0 ? p : { ...p, score: p.score + pts }];
    }),
  );
  return { ...state, players };
}

/** Snapshot every seat's score when a game starts, so the session log can name that game's winner. */
export function markGameStart(state: RoomState): RoomState {
  return {
    ...state,
    sessionStartScores: Object.fromEntries(Object.entries(state.players).map(([id, p]) => [id, p.score])),
  };
}

/**
 * End the active game: clear its state, send everyone back to town, and append the game's winner
 * to the session log using the points earned during this game.
 */
export function finishToTown(state: RoomState, gameId: RoomState['game'], now?: number): RoomState {
  const starts = state.sessionStartScores ?? {};
  const deltas: Record<string, number> = {};
  for (const [id, p] of Object.entries(state.players)) deltas[id] = p.score - (starts[id] ?? 0);
  const top = Math.max(0, ...Object.values(deltas));
  const winners = top > 0
    ? Object.keys(deltas).filter((id) => deltas[id] === top).sort((a, b) => {
        const pa = state.players[a]!, pb = state.players[b]!;
        return pa.joinedAt - pb.joinedAt || a.localeCompare(b);
      })
    : [];
  const entry: SessionGame = { game: gameId ?? 'hot-takes', winners };
  const { sessionStartScores: _done, ...rest } = state;
  const cleared = clearGames(rest as RoomState);
  const next: RoomState = {
    ...cleared,
    phase: 'town',
    game: null,
    townEndsAt: null,
    players: respawn(state.players),
    sessionGames: [...(state.sessionGames ?? []), entry],
  };
  return withDeadline(next, now);
}

/** A player cannot act while sitting out as an audience member. */
export function requirePlaying(state: RoomState, id: string): Player {
  const p = playerOf(state, id);
  if (!p) throw new RoomError('no-such-player', 'Join the room before playing.');
  if (p.watching) throw new RoomError('wrong-phase', 'You are watching this game. Join in to play.');
  return p;
}
