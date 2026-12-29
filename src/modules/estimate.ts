// Estimate It: numeric questions from MILL Markdown decks. Closest guess pays 100, then 70, 40
// and 10; ties share a rank. A phone may change its guess until the reveal.

import { drawIds } from '../deck.ts';
import { RoomError } from '../errors.ts';
import { setGameState, gameStateOf } from '../game-state.ts';
import { addScores, finishToTown, markGameStart, ownValue, requireHost, requirePlaying, withDeadline } from '../helpers.ts';
import type { EstimateGame, EstimateResult, Player, RoomState } from '../state-types.ts';
import type { AdvanceExpect, ConfigureOptions, GameModule, GameOptions, PlayerAction } from '../game-module.ts';
import { ESTIMATE_PACK_LIST, estimatePackById, type EstimateQuestion } from '../estimate.ts';

export const ESTIMATE_ROUND_RANGE = { min: 3, max: 12 } as const;
export const ESTIMATE_DEFAULT_ROUNDS = 6;
export const MAX_ESTIMATE = 1_000_000_000;
const MIN_PLAYERS = 2;

function resolvePack(raw: string | undefined): string {
  if (!raw) return 'team-classics';
  const byId = ESTIMATE_PACK_LIST.find((p) => p.id === raw);
  if (byId) return byId.id;
  const byTitle = ESTIMATE_PACK_LIST.find((p) => p.title === raw);
  return byTitle?.id ?? 'team-classics';
}

function set(state: RoomState, game: EstimateGame): RoomState {
  return setGameState(state, 'estimate-it', game);
}

function get(state: RoomState): EstimateGame | null {
  return gameStateOf<EstimateGame>(state, 'estimate-it');
}

function validateRounds(rounds: number, packId: string): void {
  const max = Math.min(ESTIMATE_ROUND_RANGE.max, estimatePackById(packId).items.length);
  if (!Number.isInteger(rounds) || rounds < ESTIMATE_ROUND_RANGE.min || rounds > max) {
    throw new RoomError('wrong-phase', `Pick between ${ESTIMATE_ROUND_RANGE.min} and ${max} questions.`);
  }
}

function launch(state: RoomState, options: GameOptions): RoomState {
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  if (online.length < MIN_PLAYERS) throw new RoomError('no-such-player', 'Estimate It needs at least two players.');
  const pack = resolvePack(options.pack);
  const max = Math.min(ESTIMATE_ROUND_RANGE.max, estimatePackById(pack).items.length);
  const totalRounds = options.rounds ?? Math.min(ESTIMATE_DEFAULT_ROUNDS, max);
  validateRounds(totalRounds, pack);
  const serial = state.gameCount + 1;
  const started = markGameStart(state);
  return set({
    ...started,
    gameCount: serial,
    townEndsAt: null,
    phase: 'lobby',
    game: 'estimate-it',
    phaseEndsAt: null,
  }, { serial, round: 1, totalRounds, question: null, guesses: {}, result: null, pack });
}

function drawQuestion(state: RoomState, packId: string): { state: RoomState; question: EstimateQuestion } {
  const items = estimatePackById(packId).items;
  const drawn = drawIds(state, `estimate:${packId}`, items.map((q) => q.id), 1);
  const question = items.find((q) => q.id === drawn.ids[0])!;
  return { state: drawn.state, question: question };
}

/** Closest estimate pays 100, second 70, third 40 and the rest 10; ties share a rank. */
export function scoreEstimate(
  question: EstimateQuestion,
  guesses: Record<string, number>,
  players: Record<string, Player>,
): EstimateResult {
  const entries = Object.entries(guesses)
    .filter(([id, value]) => Object.hasOwn(players, id) && Number.isFinite(value))
    .map(([id, value]) => ({ id, error: Math.abs(value - question.answer) }))
    .sort((a, b) => a.error - b.error || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const errors = [...new Set(entries.map((e) => e.error))].sort((a, b) => a - b);
  const points: Record<string, number> = {};
  for (const entry of entries) {
    const rank = errors.indexOf(entry.error);
    points[entry.id] = rank === 0 ? 100 : rank === 1 ? 70 : rank === 2 ? 40 : 10;
  }
  return { question, order: entries.map((e) => e.id), points };
}

function step(state: RoomState, now?: number): RoomState {
  const game = get(state);
  if (!game || state.game !== 'estimate-it') throw new RoomError('no-game', 'No Estimate It game is running.');
  switch (state.phase) {
    case 'lobby': {
      const drawn = drawQuestion(state, game.pack ?? 'team-classics');
      return withDeadline(set({ ...drawn.state, phase: 'prompt' }, {
        ...game, question: drawn.question, guesses: {}, result: null,
      }), now);
    }
    case 'prompt':
      return withDeadline(set({ ...state, phase: 'answer' }, game), now);
    case 'answer': {
      const question = game.question;
      if (!question) throw new RoomError('wrong-phase', 'There is no question to score.');
      const result = scoreEstimate(question, game.guesses, state.players);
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
          ...game, round, question: drawn.question, guesses: {}, result: null,
        }), now);
      }
      return finishToTown(set(state, game), 'estimate-it', now);
    }
    default:
      throw new RoomError('no-game', 'No Estimate It game is running.');
  }
}

function configure(state: RoomState, actor: { hostKey: string }, options: ConfigureOptions): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'estimate-it' || !game || state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'Estimate It can only be set up in its lobby.');
  }
  const pack = options.pack !== undefined ? resolvePack(options.pack) : (game.pack ?? 'team-classics');
  const max = Math.min(ESTIMATE_ROUND_RANGE.max, estimatePackById(pack).items.length);
  const rounds = Math.min(options.rounds ?? (options.pack !== undefined ? Math.min(game.totalRounds, max) : game.totalRounds), max);
  validateRounds(rounds, pack);
  return set({ ...state, phaseEndsAt: null }, {
    ...game, totalRounds: rounds, round: 1, question: null, guesses: {}, result: null, pack,
  });
}

function advance(state: RoomState, actor: { hostKey: string }, expect: AdvanceExpect | undefined, now: number | undefined): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'estimate-it' || !game) throw new RoomError('no-game', 'No Estimate It game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  return step(state, now);
}

function act(state: RoomState, id: string, action: PlayerAction, _now: number | undefined): RoomState {
  const game = get(state);
  if (state.game !== 'estimate-it' || !game) throw new RoomError('no-game', 'No Estimate It game is running.');
  if (action.action !== 'estimate') throw new RoomError('wrong-phase', 'That is not an action in Estimate It.');
  if (action.round !== undefined && (action.round !== game.round || (action.serial !== undefined && action.serial !== game.serial))) {
    throw new RoomError('stale', 'That estimate was for an earlier question.');
  }
  if (state.phase !== 'answer') throw new RoomError('wrong-phase', 'Estimates are not open right now.');
  requirePlaying(state, id);
  const value = typeof action.value === 'number' ? action.value : typeof action.value === 'string' && action.value.trim() !== '' ? Number(action.value) : NaN;
  if (!Number.isFinite(value)) throw new RoomError('bad-vote', 'Enter a number.');
  if (Math.abs(value) > MAX_ESTIMATE) throw new RoomError('bad-vote', 'Enter a number between -1000000000 and 1000000000.');
  return set(state, { ...game, guesses: { ...game.guesses, [id]: value } });
}

/** Whether this player still has something to send, so their phone can quieten everything else. */
function owes(state: RoomState, id: string): boolean {
  const game = get(state);
  return state.phase === 'answer' && !!game && ownValue(game.guesses, id) === undefined;
}

function allAnswered(state: RoomState): boolean {
  if (state.phase !== 'answer') return false;
  const game = get(state);
  if (!game) return false;
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  return online.length > 0 && online.every((p) => ownValue(game.guesses, p.id) !== undefined);
}

export const estimateModule: GameModule<EstimateGame> = {
  id: 'estimate-it',
  minPlayers: MIN_PLAYERS,
  roundRange: ESTIMATE_ROUND_RANGE,
  defaultRounds: ESTIMATE_DEFAULT_ROUNDS,
  packs: ESTIMATE_PACK_LIST.map((p) => p.id),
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

export { get as estimateGameOf, step as stepEstimate, resolvePack as resolveEstimatePack };
