// Per-game helpers for tests. Production code reaches a game through the module registry
// (startGame, configureGame, advanceGame, actGame in room-state.ts); these thin wrappers give the
// tests a readable name per game and a typed shape for each game's actions.

import type { AdvanceExpect, ConfigureOptions, GameOptions } from './game-module.ts';
import { startGame } from './room-state.ts';
import type { HostActor, HotTakesMode, RoomState, Vote } from './state-types.ts';
import { hotTakesModule, ROUND_RANGE, scoreHotTakes } from './modules/hot-takes.ts';
import { triviaModule, TRIVIA_ROUND_RANGE, TRIVIA_DEFAULT_ROUNDS, scoreTrivia } from './modules/trivia.ts';
import { estimateModule, ESTIMATE_ROUND_RANGE, ESTIMATE_DEFAULT_ROUNDS, scoreEstimate } from './modules/estimate.ts';
import { categoryClashModule, CATEGORY_CLASH_ROUND_RANGE, CATEGORY_CLASH_DEFAULT_ROUNDS, scoreCategoryClash } from './modules/category-clash.ts';
import { stackTraceModule, STACK_TRACE_ROUND_RANGE, STACK_TRACE_DEFAULT_ROUNDS, scoreStackTrace } from './modules/stack-trace.ts';

/** Host starts a Hot Takes game. Classic deals bundled takes; Split Decision authors rotate. */
export function startHotTakes(
  state: RoomState,
  actor: HostActor,
  mode: HotTakesMode,
  options: GameOptions = {},
): RoomState {
  return startGame(state, actor, 'hot-takes', { ...options, mode });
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
  return startGame(state, actor, 'trivia', options);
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
  return startGame(state, actor, 'estimate-it', options);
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
  return startGame(state, actor, 'category-clash', options);
}

export function configureCategoryClash(state: RoomState, actor: HostActor, options: ConfigureOptions): RoomState {
  return categoryClashModule.configure(state, actor, options) as RoomState;
}

export function advanceCategoryClash(state: RoomState, actor: HostActor, expect?: AdvanceExpect, now?: number): RoomState {
  return categoryClashModule.advance(state, actor, expect, now) as RoomState;
}

export function betCategoryClash(state: RoomState, id: string, value: number): RoomState {
  return categoryClashModule.act!(state, id, { action: 'wager', value }, undefined) as RoomState;
}

export function answerCategoryClash(
  state: RoomState,
  id: string,
  text: string,
  expect?: { round: number; serial?: number },
  now?: number,
): RoomState {
  return categoryClashModule.act!(state, id, { action: 'answer', text, round: expect?.round, serial: expect?.serial }, now) as RoomState;
}

export { scoreCategoryClash, CATEGORY_CLASH_ROUND_RANGE, CATEGORY_CLASH_DEFAULT_ROUNDS };

export function startStackTrace(state: RoomState, actor: HostActor, options: GameOptions = {}): RoomState {
  return startGame(state, actor, 'stack-trace', options);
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
