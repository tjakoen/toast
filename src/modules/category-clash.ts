// Category Clash: a painted board of categories and point values from MILL Markdown boards.
// Everyone types an answer: the fastest correct answer takes the full value, other correct
// answers take half, and the final clue can carry a wager when wagers are on.

import { drawIds, shuffled } from '../deck.ts';
import { RoomError } from '../errors.ts';
import { setGameState, gameStateOf } from '../game-state.ts';
import { addScores, finishToTown, markGameStart, ownValue, playerOf, requireHost, requirePlaying, withDeadline } from '../helpers.ts';
import type { CategoryClashAnswer, CategoryClashClueState, CategoryClashGame, CategoryClashResult, Player, RoomState } from '../state-types.ts';
import type { AdvanceExpect, ConfigureOptions, GameModule, GameOptions, PlayerAction } from '../game-module.ts';
import {
  CATEGORY_CLASH_PACK_LIST, categoryClashPackById, categoryClashPackByTitle, clashAnswerMatches, clashClueOrder,
  type CategoryClashClue, type CategoryClashPack,
} from '../category-clash.ts';

export const CATEGORY_CLASH_ROUND_RANGE = { min: 3, max: 12 } as const;
export const CATEGORY_CLASH_DEFAULT_ROUNDS = 6;
export const MAX_CLASH_ANSWER = 120;
const MIN_PLAYERS = 4;

function resolvePack(raw: string | undefined): string {
  if (!raw) return 'team-classics';
  const byId = CATEGORY_CLASH_PACK_LIST.find((p) => p.id === raw);
  if (byId) return byId.id;
  const byTitle = CATEGORY_CLASH_PACK_LIST.find((p) => p.title === raw);
  return byTitle?.id ?? 'team-classics';
}

function packOf(game: CategoryClashGame): CategoryClashPack {
  return categoryClashPackById(game.pack);
}

function set(state: RoomState, game: CategoryClashGame): RoomState {
  return setGameState(state, 'category-clash', game);
}

function get(state: RoomState): CategoryClashGame | null {
  return gameStateOf<CategoryClashGame>(state, 'category-clash');
}

const BOARD_CATEGORIES = 4;

function maxRounds(packId: string): number {
  const perBoard = categoryClashPackById(packId).categories.slice(0, BOARD_CATEGORIES)
    .reduce((n, category) => n + category.clues.length, 0);
  return Math.min(CATEGORY_CLASH_ROUND_RANGE.max, perBoard);
}

/** Four categories with the most unseen clues, and the clues to play from them, cheapest first. */
function drawBoard(state: RoomState, packId: string, rounds: number): { state: RoomState; board: string[]; order: string[] } {
  const pack = categoryClashPackById(packId);
  const key = `category-clash:${packId}`;
  const used = state.usedContent?.[key] ?? [];
  const unseen = (title: string): number =>
    pack.categories.find((c) => c.title === title)!.clues.filter((clue) => !used.includes(clue.id)).length;
  const picked = shuffled(pack.categories.map((c) => c.title), state.deckSeed ?? 0, `${key}:board`)
    .sort((a, b) => unseen(b) - unseen(a))
    .slice(0, BOARD_CATEGORIES);
  const onBoard = clashClueOrder(pack).filter((clue) => picked.includes(clue.category));
  const drawn = drawIds(state, key, onBoard.map((clue) => clue.id), rounds);
  // drawIds forgets ids outside this board, so keep the rest of the pack's history.
  const history = [...used.filter((id) => !drawn.ids.includes(id)), ...drawn.ids];
  return {
    state: { ...drawn.state, usedContent: { ...drawn.state.usedContent, [key]: history } },
    board: pack.categories.map((c) => c.title).filter((title) => picked.includes(title)),
    order: onBoard.filter((clue) => drawn.ids.includes(clue.id)).map((clue) => clue.id),
  };
}

function validateRounds(rounds: number, packId: string): void {
  const max = maxRounds(packId);
  if (!Number.isInteger(rounds) || rounds < CATEGORY_CLASH_ROUND_RANGE.min || rounds > max) {
    throw new RoomError('wrong-phase', `Pick between ${CATEGORY_CLASH_ROUND_RANGE.min} and ${max} clues.`);
  }
}

function clueForRound(pack: CategoryClashPack, game: CategoryClashGame): CategoryClashClueState {
  const all = clashClueOrder(pack);
  // A game stored before boards were drawn has no order and keeps the old one.
  const id = game.order?.[game.round - 1];
  const clue = id ? all.find((c) => c.id === id) : all[game.round - 1];
  if (!clue) throw new RoomError('wrong-phase', 'That clue is not on the board.');
  return { id: clue.id, category: clue.category, value: clue.value, text: clue.text, answer: clue.answer, accept: clue.accept };
}

function launch(state: RoomState, options: GameOptions): RoomState {
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  if (online.length < MIN_PLAYERS) throw new RoomError('no-such-player', 'Category Clash needs at least four players.');
  const pack = resolvePack(options.pack);
  const totalRounds = options.rounds ?? Math.min(CATEGORY_CLASH_DEFAULT_ROUNDS, maxRounds(pack));
  validateRounds(totalRounds, pack);
  const wagers = options.wagers !== false;
  const serial = state.gameCount + 1;
  const drawn = drawBoard(state, pack, totalRounds);
  const started = markGameStart(drawn.state);
  return set({
    ...started,
    gameCount: serial,
    townEndsAt: null,
    phase: 'lobby',
    game: 'category-clash',
    phaseEndsAt: null,
  }, { serial, round: 1, totalRounds, pack, wagers, board: drawn.board, order: drawn.order, clue: null, answers: {}, result: null });
}

/** Score one clue. The fastest correct answer gets full value, other correct half; final wagers win or lose the wager. */
const CLASH_FULL_VALUE_MS = 10_000;
/** The smallest final bet, and what a player who answers without betting has at stake. */
export const MIN_BET = 100;
export const betCap = (score: number): number => Math.max(MIN_BET, score);

export function scoreCategoryClash(
  clue: CategoryClashClueState,
  answers: Record<string, CategoryClashAnswer>,
  players: Record<string, Player>,
  wagerRound: boolean,
  bets: Record<string, number> = {},
): CategoryClashResult {
  const entries = Object.entries(answers)
    .filter(([id]) => Object.hasOwn(players, id))
    .map(([id, answer]) => ({ id, ...answer, correct: clashAnswerMatches(clue, answer.text) }))
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const correctIds = entries.filter((e) => e.correct).map((e) => e.id);
  const fastestId = correctIds[0] ?? null;
  const points: Record<string, number> = {};
  const wagers: Record<string, number> = {};
  if (wagerRound) {
    // A placed bet counts even without an answer, or betting and staying quiet would be free.
    const ids = new Set([...entries.map((e) => e.id), ...Object.keys(bets).filter((id) => Object.hasOwn(players, id))]);
    for (const id of ids) {
      const wager = ownValue(bets, id) ?? MIN_BET;
      wagers[id] = wager;
      points[id] = correctIds.includes(id) ? wager : -wager;
    }
  } else {
    for (const entry of entries) {
      if (!entry.correct) continue;
      // Everyone right within ten seconds of the first right answer gets full value.
      const first = entries.find((e) => e.id === fastestId)!.at;
      points[entry.id] = entry.at - first <= CLASH_FULL_VALUE_MS ? clue.value : Math.ceil(clue.value / 2);
    }
  }
  return { clue, correctIds, fastestId, points, wagers, answers: { ...answers }, wagerRound };
}

function step(state: RoomState, now?: number): RoomState {
  const game = get(state);
  if (!game || state.game !== 'category-clash') throw new RoomError('no-game', 'No Category Clash game is running.');
  switch (state.phase) {
    case 'lobby':
      return withDeadline(set({ ...state, phase: 'prompt' }, {
        ...game,
        clue: clueForRound(packOf(game), game),
        answers: {},
        bets: {},
        result: null,
      }), now);
    case 'prompt':
      return withDeadline(set({ ...state, phase: 'answer' }, { ...game, answers: {}, result: null }), now);
    case 'answer': {
      if (!game.clue) throw new RoomError('wrong-phase', 'There is no clue to score.');
      const wagerRound = game.wagers && game.round === game.totalRounds;
      const result = scoreCategoryClash(game.clue, game.answers, state.players, wagerRound, game.bets);
      const scored = addScores(state, result.points);
      return withDeadline(set({ ...scored, phase: 'reveal' }, { ...game, result }), now);
    }
    case 'reveal':
      return withDeadline(set({ ...state, phase: 'score' }, game), now);
    case 'score': {
      if (game.round < game.totalRounds) {
        const round = game.round + 1;
        return withDeadline(set({ ...state, phase: 'prompt' }, {
          ...game,
          round,
          clue: clueForRound(packOf(game), { ...game, round }),
          answers: {},
          bets: {},
          result: null,
        }), now);
      }
      return finishToTown(set(state, game), 'category-clash', now);
    }
    default:
      throw new RoomError('no-game', 'No Category Clash game is running.');
  }
}

function configure(state: RoomState, actor: { hostKey: string }, options: ConfigureOptions): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'category-clash' || !game || state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'Category Clash can only be set up in its lobby.');
  }
  const pack = options.pack !== undefined ? resolvePack(options.pack) : (game.pack ?? 'team-classics');
  const max = maxRounds(pack);
  const rounds = Math.min(options.rounds ?? (options.pack !== undefined ? Math.min(game.totalRounds, max) : game.totalRounds), max);
  validateRounds(rounds, pack);
  const wagers = options.wagers ?? game.wagers;
  return set({ ...state, phaseEndsAt: null }, {
    ...game, totalRounds: rounds, round: 1, pack, wagers, clue: null, answers: {}, result: null,
  });
}

function advance(state: RoomState, actor: { hostKey: string }, expect: AdvanceExpect | undefined, now: number | undefined): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'category-clash' || !game) throw new RoomError('no-game', 'No Category Clash game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  return step(state, now);
}

function act(state: RoomState, id: string, action: PlayerAction, now: number | undefined): RoomState {
  const game = get(state);
  if (state.game !== 'category-clash' || !game) throw new RoomError('no-game', 'No Category Clash game is running.');
  if (action.action !== 'answer' && action.action !== 'wager') throw new RoomError('wrong-phase', 'That is not an action in Category Clash.');
  if (action.round !== undefined && (action.round !== game.round || (action.serial !== undefined && action.serial !== game.serial))) {
    throw new RoomError('stale', 'That answer was for an earlier clue.');
  }
  if (action.action === 'wager') {
    if (state.phase !== 'prompt' || !(game.wagers && game.round === game.totalRounds)) {
      throw new RoomError('wrong-phase', 'Bets are only open before the final clue shows.');
    }
    requirePlaying(state, id);
    const cap = betCap(playerOf(state, id)?.score ?? 0);
    const raw = action.value === undefined || action.value === '' ? NaN : Number(action.value);
    if (!Number.isInteger(raw) || raw < MIN_BET || raw > cap) {
      throw new RoomError('bad-vote', `Bet a whole number from ${MIN_BET} to ${cap}.`);
    }
    return set(state, { ...game, bets: { ...game.bets, [id]: raw } });
  }
  if (state.phase !== 'answer') throw new RoomError('wrong-phase', 'Answers are not open right now.');
  requirePlaying(state, id);
  const clue = game.clue;
  if (!clue) throw new RoomError('wrong-phase', 'There is no clue open.');
  const text = String(action.text ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_CLASH_ANSWER);
  if (!text) throw new RoomError('bad-vote', 'Type an answer first.');
  return set(state, { ...game, answers: { ...game.answers, [id]: { text, at: now ?? 0 } } });
}

/** Whether this player still has something to send, so their phone can quieten everything else. */
function owes(state: RoomState, id: string): boolean {
  const game = get(state);
  if (!game) return false;
  if (state.phase === 'prompt') return game.wagers && game.round === game.totalRounds && ownValue(game.bets ?? {}, id) === undefined;
  return state.phase === 'answer' && ownValue(game.answers, id) === undefined;
}

function allAnswered(state: RoomState): boolean {
  if (state.phase !== 'answer') return false;
  const game = get(state);
  if (!game) return false;
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  return online.length > 0 && online.every((p) => ownValue(game.answers, p.id) !== undefined);
}

export const categoryClashModule: GameModule<CategoryClashGame> = {
  id: 'category-clash',
  minPlayers: MIN_PLAYERS,
  roundRange: CATEGORY_CLASH_ROUND_RANGE,
  defaultRounds: CATEGORY_CLASH_DEFAULT_ROUNDS,
  packs: CATEGORY_CLASH_PACK_LIST.map((p) => p.id),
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

export { get as categoryClashGameOf, step as stepCategoryClash, resolvePack as resolveCategoryClashPack };
export { categoryClashPackByTitle };
