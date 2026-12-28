// Generic storage for the active game's private state. Each game module owns the shape of its
// own state, so adding a game needs no new field on RoomState.
//
// The bakery-era fields (hotTakes, trivia, estimate) stay as mirrors for stored rooms and older
// callers. They are written whenever the matching module's state changes and read only by tests
// and hydration; the engine itself always reads gameStates.

import type { GameId, RoomState } from './state-types.ts';

const MIRROR: Record<string, keyof RoomState> = {
  'hot-takes': 'hotTakes',
  trivia: 'trivia',
  'estimate-it': 'estimate',
};

export function gameStateOf<T>(state: RoomState, id: GameId): T | null {
  const value = state.gameStates?.[id];
  return (value ?? null) as T | null;
}

export function activeGameState<T>(state: RoomState): T | null {
  if (!state.game) return null;
  return gameStateOf<T>(state, state.game);
}

export function setGameState<T>(state: RoomState, id: GameId, value: T | null): RoomState {
  const gameStates = { ...(state.gameStates ?? {}) };
  if (value === null) delete gameStates[id];
  else gameStates[id] = value as unknown;
  const next: RoomState = { ...state, gameStates };
  const mirror = MIRROR[id];
  if (mirror) (next as unknown as Record<string, unknown>)[mirror] = value;
  return next;
}

/** Clear every active game and its legacy mirrors, leaving the rest of the room alone. */
export function clearGames(state: RoomState): RoomState {
  return {
    ...state,
    gameStates: {},
    hotTakes: null,
    trivia: null,
    estimate: null,
  } as RoomState;
}
