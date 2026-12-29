// Name That Stack Trace: multiple-choice error snippets from MILL Markdown decks. Everyone picks
// the language or framework behind the trace; correct answers pay 100 points.

import { drawIds, shuffleOptions } from '../deck.ts';
import { RoomError } from '../errors.ts';
import { setGameState, gameStateOf } from '../game-state.ts';
import { addScores, finishToTown, markGameStart, ownValue, requireHost, requirePlaying, speedBonus, CHOICE_ANSWER_SECONDS, withDeadline } from '../helpers.ts';
import type { Player, RoomState, StackTraceGame, StackTraceResult } from '../state-types.ts';
import type { AdvanceExpect, ConfigureOptions, GameModule, GameOptions, PlayerAction } from '../game-module.ts';
import { STACK_TRACE_PACK_LIST, stackTracePackById, stackTracePackByTitle, type StackQuestion } from '../stack-trace.ts';

export const STACK_TRACE_ROUND_RANGE = { min: 3, max: 14 } as const;
export const STACK_TRACE_DEFAULT_ROUNDS = 8;
const MIN_PLAYERS = 2;

function resolvePack(raw: string | undefined): string {
  if (!raw) return 'team-classics';
  const byId = STACK_TRACE_PACK_LIST.find((p) => p.id === raw);
  if (byId) return byId.id;
  const byTitle = STACK_TRACE_PACK_LIST.find((p) => p.title === raw);
  return byTitle?.id ?? 'team-classics';
}

function set(state: RoomState, game: StackTraceGame): RoomState {
  return setGameState(state, 'stack-trace', game);
}

function get(state: RoomState): StackTraceGame | null {
  return gameStateOf<StackTraceGame>(state, 'stack-trace');
}

function maxRounds(packId: string): number {
  return Math.min(STACK_TRACE_ROUND_RANGE.max, stackTracePackById(packId).items.length);
}

function validateRounds(rounds: number, packId: string): void {
  const max = maxRounds(packId);
  if (!Number.isInteger(rounds) || rounds < STACK_TRACE_ROUND_RANGE.min || rounds > max) {
    throw new RoomError('wrong-phase', `Pick between ${STACK_TRACE_ROUND_RANGE.min} and ${max} traces.`);
  }
}

function launch(state: RoomState, options: GameOptions): RoomState {
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  if (online.length < MIN_PLAYERS) throw new RoomError('no-such-player', 'Name That Stack Trace needs at least two players.');
  const pack = resolvePack(options.pack);
  const max = maxRounds(pack);
  const totalRounds = options.rounds ?? Math.min(STACK_TRACE_DEFAULT_ROUNDS, max);
  validateRounds(totalRounds, pack);
  const serial = state.gameCount + 1;
  const started = markGameStart(state);
  return set({
    ...started,
    gameCount: serial,
    townEndsAt: null,
    phase: 'lobby',
    game: 'stack-trace',
    phaseEndsAt: null,
  }, { serial, round: 1, totalRounds, question: null, answers: {}, result: null, pack });
}

function drawQuestion(state: RoomState, packId: string): { state: RoomState; question: StackQuestion } {
  const items = stackTracePackById(packId).items;
  const drawn = drawIds(state, `stack-trace:${packId}`, items.map((q) => q.id), 1);
  const question = items.find((q) => q.id === drawn.ids[0])!;
  return { state: drawn.state, question: shuffleOptions(question, drawn.state.deckSeed ?? 0) };
}

export function scoreStackTrace(
  question: StackQuestion,
  answers: Record<string, number>,
  players: Record<string, Player>,
  timing: { openedAt?: number; answeredAt?: Record<string, number> } = {},
): StackTraceResult {
  const counts = [0, 0, 0, 0];
  const correctIds: string[] = [];
  const points: Record<string, number> = {};
  for (const [id, choice] of Object.entries(answers)) {
    if (!Object.hasOwn(players, id) || !Number.isInteger(choice) || choice < 0 || choice > 3) continue;
    counts[choice] = counts[choice]! + 1;
    if (choice === question.answer) {
      correctIds.push(id);
      points[id] = 100 + speedBonus(timing.openedAt, ownValue(timing.answeredAt ?? {}, id), CHOICE_ANSWER_SECONDS['stack-trace']!);
    }
  }
  return { question, counts, correctIds, points };
}

function step(state: RoomState, now?: number): RoomState {
  const game = get(state);
  if (!game || state.game !== 'stack-trace') throw new RoomError('no-game', 'No Name That Stack Trace game is running.');
  switch (state.phase) {
    case 'lobby': {
      const drawn = drawQuestion(state, game.pack ?? 'team-classics');
      return withDeadline(set({ ...drawn.state, phase: 'prompt' }, {
        ...game, question: drawn.question, answers: {}, result: null,
      }), now);
    }
    case 'prompt':
      return withDeadline(set({ ...state, phase: 'answer' }, { ...game, openedAt: now, answeredAt: {} }), now);
    case 'answer': {
      const question = game.question;
      if (!question) throw new RoomError('wrong-phase', 'There is no trace to score.');
      const result = scoreStackTrace(question, game.answers, state.players, game);
      const scored = addScores(state, result.points);
      return withDeadline(set({ ...scored, phase: 'reveal' }, { ...game, result }), now);
    }
    case 'reveal':
      return withDeadline(set({ ...state, phase: 'score' }, game), now);
    case 'score': {
      if (game.round < game.totalRounds) {
        const round = game.round + 1;
        const drawn = drawQuestion(state, game.pack ?? 'team-classics');
        return withDeadline(set({ ...drawn.state, phase: 'prompt' }, {
          ...game, round, question: drawn.question, answers: {}, result: null,
        }), now);
      }
      return finishToTown(set(state, game), 'stack-trace', now);
    }
    default:
      throw new RoomError('no-game', 'No Name That Stack Trace game is running.');
  }
}

function configure(state: RoomState, actor: { hostKey: string }, options: ConfigureOptions): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'stack-trace' || !game || state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'Name That Stack Trace can only be set up in its lobby.');
  }
  const pack = options.pack !== undefined ? resolvePack(options.pack) : (game.pack ?? 'team-classics');
  const max = maxRounds(pack);
  const rounds = Math.min(options.rounds ?? (options.pack !== undefined ? Math.min(game.totalRounds, max) : game.totalRounds), max);
  validateRounds(rounds, pack);
  return set({ ...state, phaseEndsAt: null }, {
    ...game, totalRounds: rounds, round: 1, question: null, answers: {}, result: null, pack,
  });
}

function advance(state: RoomState, actor: { hostKey: string }, expect: AdvanceExpect | undefined, now: number | undefined): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'stack-trace' || !game) throw new RoomError('no-game', 'No Name That Stack Trace game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  return step(state, now);
}

function act(state: RoomState, id: string, action: PlayerAction, _now: number | undefined): RoomState {
  const game = get(state);
  if (state.game !== 'stack-trace' || !game) throw new RoomError('no-game', 'No Name That Stack Trace game is running.');
  if (action.action !== 'answer') throw new RoomError('wrong-phase', 'That is not an action in Name That Stack Trace.');
  if (action.round !== undefined && (action.round !== game.round || (action.serial !== undefined && action.serial !== game.serial))) {
    throw new RoomError('stale', 'That answer was for an earlier trace.');
  }
  if (state.phase !== 'answer') throw new RoomError('wrong-phase', 'Answers are not open right now.');
  requirePlaying(state, id);
  const choice = typeof action.choice === 'string' ? Number(action.choice) : action.choice;
  if (!Number.isInteger(choice) || (choice as number) < 0 || (choice as number) > 3) {
    throw new RoomError('bad-vote', 'Pick one of the four answers.');
  }
  // Repeating the same pick keeps the first time; changing it starts again from now.
  const kept = ownValue(game.answers, id) === choice ? ownValue(game.answeredAt ?? {}, id) : undefined;
  const at = kept ?? _now;
  return set(state, {
    ...game,
    answers: { ...game.answers, [id]: choice as number },
    answeredAt: at === undefined ? game.answeredAt : { ...game.answeredAt, [id]: at },
  });
}

/** Whether this player still has something to send, so their phone can quieten everything else. */
function owes(state: RoomState, id: string): boolean {
  const game = get(state);
  return state.phase === 'answer' && !!game && ownValue(game.answers, id) === undefined;
}

function allAnswered(state: RoomState): boolean {
  if (state.phase !== 'answer') return false;
  const game = get(state);
  if (!game) return false;
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  return online.length > 0 && online.every((p) => ownValue(game.answers, p.id) !== undefined);
}

export const stackTraceModule: GameModule<StackTraceGame> = {
  id: 'stack-trace',
  minPlayers: MIN_PLAYERS,
  roundRange: STACK_TRACE_ROUND_RANGE,
  defaultRounds: STACK_TRACE_DEFAULT_ROUNDS,
  packs: STACK_TRACE_PACK_LIST.map((p) => p.id),
  get, set,
  start(state, actor, options) {
    requireHost(state, actor);
    if (state.phase !== 'town') throw new RoomError('wrong-phase', 'A game is already running.');
    if (options.gameCount !== undefined && options.gameCount !== state.gameCount) {
      throw new RoomError('stale', 'That start was for an earlier game.');
    }
    return launch(state, options);
  },
  launch,
  configure, advance, step, act, allAnswered, owes,
};

export { get as stackTraceGameOf, step as stepStackTrace, resolvePack as resolveStackTracePack };
export { stackTracePackByTitle };
