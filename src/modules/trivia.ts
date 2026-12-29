// Trivia: four-option questions from MILL Markdown decks. Everyone answers on their phone and a
// correct answer pays 100 points.

import { drawIds, shuffleOptions } from '../deck.ts';
import { RoomError } from '../errors.ts';
import { setGameState, gameStateOf } from '../game-state.ts';
import {
  addScores, finishToTown, markGameStart, requireHost, requirePlaying, speedBonus, CHOICE_ANSWER_SECONDS, withDeadline, playerOf, ownValue,
} from '../helpers.ts';
import type { Player, RoomState, TriviaGame, TriviaResult } from '../state-types.ts';
import type { AdvanceExpect, ConfigureOptions, GameModule, GameOptions, PlayerAction } from '../game-module.ts';
import { TRIVIA_PACK_LIST, triviaPackById, triviaPackByTitle, type TriviaQuestion } from '../trivia.ts';

export const TRIVIA_ROUND_RANGE = { min: 3, max: 12 } as const;
export const TRIVIA_DEFAULT_ROUNDS = 10;
const MIN_PLAYERS = 2;

function resolvePack(raw: string | undefined): string {
  if (!raw) return 'team-classics';
  const byId = TRIVIA_PACK_LIST.find((p) => p.id === raw);
  if (byId) return byId.id;
  const byTitle = TRIVIA_PACK_LIST.find((p) => p.title === raw);
  return byTitle?.id ?? 'team-classics';
}

function currentPack(game: TriviaGame) {
  return triviaPackById(game.pack ?? 'team-classics');
}

function set(state: RoomState, game: TriviaGame): RoomState {
  return setGameState(state, 'trivia', game);
}

function get(state: RoomState): TriviaGame | null {
  return gameStateOf<TriviaGame>(state, 'trivia');
}

function validateRounds(rounds: number, packId: string): void {
  const pack = triviaPackById(packId);
  const max = Math.min(TRIVIA_ROUND_RANGE.max, pack.items.length);
  if (!Number.isInteger(rounds) || rounds < TRIVIA_ROUND_RANGE.min || rounds > max) {
    throw new RoomError('wrong-phase', `Pick between ${TRIVIA_ROUND_RANGE.min} and ${max} questions.`);
  }
}

function launch(state: RoomState, options: GameOptions): RoomState {
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  if (online.length < MIN_PLAYERS) throw new RoomError('no-such-player', 'Trivia needs at least two players.');
  const pack = resolvePack(options.pack);
  const max = Math.min(TRIVIA_ROUND_RANGE.max, triviaPackById(pack).items.length);
  const totalRounds = options.rounds ?? Math.min(TRIVIA_DEFAULT_ROUNDS, max);
  validateRounds(totalRounds, pack);
  const serial = state.gameCount + 1;
  const started = markGameStart(state);
  return set({
    ...started,
    gameCount: serial,
    townEndsAt: null,
    phase: 'lobby',
    game: 'trivia',
    phaseEndsAt: null,
  }, { serial, round: 1, totalRounds, question: null, answers: {}, result: null, pack });
}

function drawQuestion(state: RoomState, packId: string): { state: RoomState; question: TriviaQuestion } {
  const items = triviaPackById(packId).items;
  const drawn = drawIds(state, `trivia:${packId}`, items.map((q) => q.id), 1);
  const question = items.find((q) => q.id === drawn.ids[0])!;
  return { state: drawn.state, question: shuffleOptions(question, drawn.state.deckSeed ?? 0) };
}

/** Score every recorded answer for the current question. Correct answers pay 100 points. */
export function scoreTrivia(
  question: TriviaQuestion,
  answers: Record<string, number>,
  players: Record<string, Player>,
  timing: { openedAt?: number; answeredAt?: Record<string, number> } = {},
): TriviaResult {
  const counts = [0, 0, 0, 0];
  const correctIds: string[] = [];
  const points: Record<string, number> = {};
  for (const [id, choice] of Object.entries(answers)) {
    if (!Object.hasOwn(players, id) || !Number.isInteger(choice) || choice < 0 || choice > 3) continue;
    counts[choice] = counts[choice]! + 1;
    if (choice === question.answer) {
      correctIds.push(id);
      points[id] = 100 + speedBonus(timing.openedAt, ownValue(timing.answeredAt ?? {}, id), CHOICE_ANSWER_SECONDS['trivia']!);
    }
  }
  return { question, counts, correctIds, points };
}

function step(state: RoomState, now?: number): RoomState {
  const game = get(state);
  if (!game || state.game !== 'trivia') throw new RoomError('no-game', 'No Trivia game is running.');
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
      if (!question) throw new RoomError('wrong-phase', 'There is no question to score.');
      const result = scoreTrivia(question, game.answers, state.players, game);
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
      return finishToTown(set(state, game), 'trivia', now);
    }
    default:
      throw new RoomError('no-game', 'No Trivia game is running.');
  }
}

function configure(state: RoomState, actor: { hostKey: string }, options: ConfigureOptions): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'trivia' || !game || state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'Trivia can only be set up in its lobby.');
  }
  const pack = options.pack !== undefined ? resolvePack(options.pack) : (game.pack ?? 'team-classics');
  const max = Math.min(TRIVIA_ROUND_RANGE.max, triviaPackById(pack).items.length);
  const rounds = Math.min(options.rounds ?? (options.pack !== undefined ? Math.min(game.totalRounds, max) : game.totalRounds), max);
  validateRounds(rounds, pack);
  return set({ ...state, phaseEndsAt: null }, {
    ...game, totalRounds: rounds, round: 1, question: null, answers: {}, result: null, pack,
  });
}

function advance(state: RoomState, actor: { hostKey: string }, expect: AdvanceExpect | undefined, now: number | undefined): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'trivia' || !game) throw new RoomError('no-game', 'No Trivia game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  return step(state, now);
}

function act(state: RoomState, id: string, action: PlayerAction, _now: number | undefined): RoomState {
  const game = get(state);
  if (state.game !== 'trivia' || !game) throw new RoomError('no-game', 'No Trivia game is running.');
  if (action.action !== 'answer') throw new RoomError('wrong-phase', 'That is not an action in Trivia.');
  if (action.round !== undefined && (action.round !== game.round || (action.serial !== undefined && action.serial !== game.serial))) {
    throw new RoomError('stale', 'That answer was for an earlier question.');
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

export const triviaModule: GameModule<TriviaGame> = {
  id: 'trivia',
  minPlayers: MIN_PLAYERS,
  roundRange: TRIVIA_ROUND_RANGE,
  defaultRounds: TRIVIA_DEFAULT_ROUNDS,
  packs: TRIVIA_PACK_LIST.map((p) => p.id),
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

export { get as triviaGameOf, step as stepTrivia, resolvePack as resolveTriviaPack };
export const questionPack = currentPack;
export { triviaPackByTitle };
