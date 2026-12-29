// Hot Takes: Classic bundled takes and Split Decision, where one player writes a take the room
// votes on. Rules are pure; the room engine only calls these hooks.

import { drawIds } from '../deck.ts';
import { RoomError } from '../errors.ts';
import { setGameState, gameStateOf } from '../game-state.ts';
import {
  PHASE_SECONDS, addScores, finishToTown, markGameStart, nextOnlineFrom, ownValue, playerOf,
  playerOrder, requireHost, requirePlaying, withDeadline,
} from '../helpers.ts';
import type { HotTakesGame, HotTakesMode, HotTakesResult, HotTakesTake, Player, RoomState, RoomTheme, Vote } from '../state-types.ts';
import type { AdvanceExpect, ConfigureOptions, GameModule, GameOptions, PlayerAction } from '../game-module.ts';
import { HOT_TAKES, CHRISTMAS_TAKES, HALLOWEEN_TAKES, hotTakesPackById, hotTakesPackByTitle, HOT_TAKES_PACK_LIST } from '../hot-takes.ts';

export const ROUND_RANGE = { min: 3, max: 12 } as const;
export const SLIT_MIN_PLAYERS = 3;
const MIN_PLAYERS = 3;
const MAX_TAKE = 160;

function packKey(pack: string | undefined): string {
  if (!pack) return 'classic';
  return HOT_TAKES_PACK_LIST.find((p) => p.id === pack)?.id
    ?? HOT_TAKES_PACK_LIST.find((p) => p.title === pack)?.id
    ?? 'classic';
}

function takeDeck(theme: RoomTheme, pack: string | undefined): { idPrefix: string; texts: readonly string[] } {
  const chosen = hotTakesPackById(pack) ?? hotTakesPackById('classic');
  // A seasonal room dresses the default classic deck in its holiday takes. An explicit other
  // pack (Spicy) still wins, so the host's content pack choice is never silently replaced.
  if (chosen.id === 'classic') {
    if (theme === 'christmas') return { idPrefix: 'classic', texts: CHRISTMAS_TAKES };
    if (theme === 'halloween') return { idPrefix: 'classic', texts: HALLOWEEN_TAKES };
  }
  return { idPrefix: chosen.id, texts: chosen.items.map((i) => i.text) };
}

function drawTake(state: RoomState, pack: string | undefined): { state: RoomState; take: HotTakesTake } {
  const deck = takeDeck(state.theme, pack);
  const ids = deck.texts.map((_, i) => `${deck.idPrefix}-${i + 1}`);
  // A seasonal deck shares the classic prefix, so its history is kept under its own theme.
  const drawn = drawIds(state, `hot-takes:${deck.idPrefix}:${state.theme}`, ids, 1);
  const id = drawn.ids[0]!;
  return { state: drawn.state, take: { id, text: deck.texts[ids.indexOf(id)]!, authorId: null } };
}

function authorForRound(state: RoomState, round: number): string | null {
  const order = playerOrder(state);
  if (order.length === 0) return null;
  return nextOnlineFrom(state, order, (round - 1) % order.length);
}

/** The next online player after the current writer, or the first online player when none was set. */
function nextWriter(state: RoomState, game: HotTakesGame, skipCurrent: boolean): string | null {
  const order = playerOrder(state);
  if (order.length === 0) return null;
  const current = game.authorId ? order.indexOf(game.authorId) : -1;
  if (current < 0) return nextOnlineFrom(state, order, 0);
  if (!skipCurrent) {
    if (playerOf(state, game.authorId!)?.online) return game.authorId!;
    return nextOnlineFrom(state, order, (current + 1) % order.length);
  }
  // Skip the current author when someone else is online.
  const onlineOthers = order.filter((id) => id !== game.authorId && playerOf(state, id)?.online);
  if (onlineOthers.length === 0) return null;
  for (let step = 1; step <= order.length; step++) {
    const id = order[(current + step) % order.length]!;
    if (id !== game.authorId && playerOf(state, id)?.online) return id;
  }
  return null;
}

function set(state: RoomState, game: HotTakesGame): RoomState {
  return setGameState(state, 'hot-takes', game);
}

function get(state: RoomState): HotTakesGame | null {
  return gameStateOf<HotTakesGame>(state, 'hot-takes');
}

function launch(state: RoomState, mode: HotTakesMode, options: GameOptions): RoomState {
  const order = playerOrder(state);
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  if (online.length < MIN_PLAYERS) {
    throw new RoomError('no-such-player', 'Hot Takes needs at least three players.');
  }
  const totalRounds = options.rounds ?? (mode === 'split' ? Math.min(order.length * 2, ROUND_RANGE.max) : 5);
  if (!Number.isInteger(totalRounds) || totalRounds < 1 || totalRounds > ROUND_RANGE.max) {
    throw new RoomError('wrong-phase', 'Rounds must be a positive number up to 12.');
  }
  const pack = packKey(options.pack);
  const serial = state.gameCount + 1;
  const started = markGameStart(state);
  const next = set({
    ...started,
    gameCount: serial,
    townEndsAt: null,
    phase: 'lobby',
    game: 'hot-takes',
    phaseEndsAt: null,
  }, {
    serial, mode, round: 1, totalRounds, take: null,
    authorId: mode === 'split' ? authorForRound(state, 1) : null,
    votes: {}, guesses: {}, result: null, pack,
  });
  return next;
}

function step(state: RoomState, now?: number): RoomState {
  const game = get(state);
  if (!game || state.game !== 'hot-takes') throw new RoomError('no-game', 'No Hot Takes game is running.');
  switch (state.phase) {
    case 'lobby':
      if (game.mode === 'classic') {
        const drawn = drawTake(state, game.pack);
        return withDeadline(set({ ...drawn.state, phase: 'prompt' }, {
          ...game, take: drawn.take, authorId: null, votes: {}, guesses: {}, result: null,
        }), now);
      }
      return withDeadline(set({ ...state, phase: 'prompt' }, {
        ...game, take: null, authorId: authorForRound(state, game.round), votes: {}, guesses: {}, result: null,
      }), now);
    case 'prompt': {
      if (game.mode !== 'split') {
        return withDeadline(set({ ...state, phase: 'answer' }, { ...game, votes: {}, guesses: {}, result: null }), now);
      }
      const author = game.authorId ? playerOf(state, game.authorId) : undefined;
      const others = Object.values(state.players).filter((p) => p.online && !p.watching && p.id !== game.authorId);
      if (!author?.online) {
        // The author dropped before writing: give the round to the next online player.
        const order = playerOrder(state);
        const at = game.authorId ? order.indexOf(game.authorId) : -1;
        const authorId = order.length > 0
          ? nextOnlineFrom(state, order, at >= 0 ? (at + 1) % order.length : 0)
          : null;
        if (!authorId) throw new RoomError('wrong-phase', 'Nobody is online to write the take.');
        if (playerOf(state, authorId)?.watching) throw new RoomError('wrong-phase', 'Nobody is online to write the take.');
        return withDeadline(set({ ...state, phase: 'prompt' }, { ...game, take: null, authorId, votes: {}, guesses: {}, result: null }), now);
      }
      // The host (or the prompt clock) skipped an author who is here but did not write.
      if (others.length === 0) throw new RoomError('wrong-phase', 'No other online player can take the round.');
      const order = playerOrder(state);
      const at = order.indexOf(game.authorId!);
      // Preserve rotation: pick the next online player after the current author's roster slot.
      let authorId: string | null = null;
      for (let step = 1; step <= order.length; step++) {
        const id = order[(at + step) % order.length]!;
        const p = playerOf(state, id);
        if (id !== game.authorId && p?.online && !p.watching) { authorId = id; break; }
      }
      if (!authorId) throw new RoomError('wrong-phase', 'No other online player can take the round.');
      return withDeadline(set({ ...state, phase: 'prompt' }, { ...game, take: null, authorId, votes: {}, guesses: {}, result: null }), now);
    }
    case 'answer': {
      const take = game.take;
      if (!take) throw new RoomError('wrong-phase', 'There is no take to reveal.');
      const result = scoreHotTakes(game.mode, take, game.votes, state.players, game.guesses);
      const scored = addScores(state, { ...result.voterPoints, ...(result.authorId && result.authorPoints > 0 ? { [result.authorId]: result.authorPoints } : {}) });
      return withDeadline(set({ ...scored, phase: 'reveal' }, { ...game, result }), now);
    }
    case 'reveal':
      return withDeadline(set({ ...state, phase: 'score' }, game), now);
    case 'score': {
      if (game.round < game.totalRounds) {
        const round = game.round + 1;
        const next = { ...game, round, take: null, authorId: null, votes: {}, guesses: {}, result: null };
        if (game.mode === 'classic') {
          const drawn = drawTake(state, game.pack);
          return withDeadline(set({ ...drawn.state, phase: 'prompt' }, { ...next, take: drawn.take }), now);
        }
        return withDeadline(set({ ...state, phase: 'prompt' }, { ...next, authorId: authorForRound(state, round) }), now);
      }
      return finishToTown(set(state, game), 'hot-takes', now);
    }
    default:
      throw new RoomError('no-game', 'No Hot Takes game is running.');
  }
}

/** Vote tallies and round points. Voters read the room (+100 majority, +150 minority, ties +100); Split authors score for closeness. */
export function scoreHotTakes(
  mode: HotTakesMode,
  take: HotTakesTake,
  votes: Record<string, Vote>,
  players: Record<string, Player>,
  guesses: Record<string, Vote> = {},
): HotTakesResult {
  const entries = Object.entries(votes).filter(([id]) => Object.hasOwn(players, id) && (mode !== 'split' || id !== take.authorId));
  const agree = entries.filter(([, v]) => v === 'agree').length;
  const disagree = entries.length - agree;
  const total = entries.length;
  const majority: Vote | null = total === 0 || agree === disagree ? null : agree > disagree ? 'agree' : 'disagree';
  // The vote scores nothing, so there is no reason to vote against your own opinion. A dead even room
  // has no majority and pays no guess.
  const voterPoints: Record<string, number> = Object.fromEntries(
    entries.map(([id]) => [id, majority !== null && ownValue(guesses, id) === majority ? 100 : 0]),
  );
  const authorId = mode === 'split' ? take.authorId : null;
  const authorPoints = authorId && total > 0
    ? 300 * (1 - Math.abs(agree - disagree) / total)
    : 0;
  return { mode, take, agree, disagree, votes: total, majority, voterPoints, authorId, authorPoints };
}

function configure(state: RoomState, actor: { hostKey: string }, options: ConfigureOptions): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'hot-takes' || !game || state.phase !== 'lobby') {
    throw new RoomError('wrong-phase', 'The game can only be set up in its lobby.');
  }
  const mode = options.mode ?? game.mode;
  const order = playerOrder(state);
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  if (online.length < MIN_PLAYERS) {
    throw new RoomError('wrong-phase', 'Hot Takes needs at least three players.');
  }
  const rounds = options.rounds ?? (options.mode && options.mode !== game.mode && mode === 'split' ? Math.min(order.length * 2, ROUND_RANGE.max) : game.totalRounds);
  if (!Number.isInteger(rounds) || rounds < ROUND_RANGE.min || rounds > ROUND_RANGE.max) {
    throw new RoomError('wrong-phase', `Pick between ${ROUND_RANGE.min} and ${ROUND_RANGE.max} rounds.`);
  }
  const pack = options.pack !== undefined ? packKey(options.pack) : game.pack;
  return set({ ...state, phaseEndsAt: null }, {
    ...game, mode, totalRounds: rounds, round: 1, pack,
    authorId: mode === 'split' ? authorForRound(state, 1) : null,
  });
}

function advance(state: RoomState, actor: { hostKey: string }, expect: AdvanceExpect | undefined, now: number | undefined): RoomState {
  requireHost(state, actor);
  const game = get(state);
  if (state.game !== 'hot-takes' || !game) throw new RoomError('no-game', 'No Hot Takes game is running.');
  if (expect && (expect.phase !== state.phase || expect.round !== game.round
    || (expect.serial !== undefined && expect.serial !== game.serial))) {
    throw new RoomError('stale', 'That move was for an earlier phase.');
  }
  return step(state, now);
}

function act(state: RoomState, id: string, action: PlayerAction, now: number | undefined): RoomState {
  const game = get(state);
  if (state.game !== 'hot-takes' || !game) throw new RoomError('no-game', 'No Hot Takes game is running.');
  if (action.round !== undefined && (action.round !== game.round || (action.serial !== undefined && action.serial !== game.serial))) {
    throw new RoomError('stale', action.action === 'take' ? 'That take was for an earlier round.' : 'That vote was for an earlier take.');
  }
  requirePlaying(state, id);
  if (action.action === 'take') {
    if (game.mode !== 'split') throw new RoomError('wrong-phase', 'Classic Hot Takes uses bundled takes.');
    if (state.phase !== 'prompt') throw new RoomError('wrong-phase', 'The take is already in.');
    if (id !== game.authorId) throw new RoomError('wrong-phase', 'Only this round\'s author can write the take.');
    const clean = String(action.text ?? '').trim().slice(0, MAX_TAKE);
    if (!clean) throw new RoomError('take-empty', 'Write a take first.');
    return withDeadline(set({ ...state, phase: 'answer' }, {
      ...game,
      take: { id: `split-${game.round}-${id}`, text: clean, authorId: id },
      votes: {}, guesses: {}, result: null,
    }), now);
  }
  if (action.action === 'vote' || action.action === 'guess') {
    if (state.phase !== 'answer') throw new RoomError('wrong-phase', 'Voting is not open right now.');
    const choice = action.choice;
    if (choice !== 'agree' && choice !== 'disagree') throw new RoomError('bad-vote', 'Vote agree or disagree.');
    if (game.mode === 'split' && game.authorId === id) {
      throw new RoomError('author-cannot-vote', 'You wrote this take, so you sit this vote out.');
    }
    return set(state, action.action === 'vote'
      ? { ...game, votes: { ...game.votes, [id]: choice } }
      : { ...game, guesses: { ...game.guesses, [id]: choice } });
  }
  throw new RoomError('wrong-phase', 'That is not an action in Hot Takes.');
}

/** Whether this player still has something to send, so their phone can quieten everything else. */
function owes(state: RoomState, id: string): boolean {
  const game = get(state);
  if (!game) return false;
  if (state.phase === 'prompt') return game.mode === 'split' && game.authorId === id;
  if (state.phase !== 'answer' || (game.mode === 'split' && game.authorId === id)) return false;
  return ownValue(game.votes, id) === undefined || ownValue(game.guesses ?? {}, id) === undefined;
}

function allAnswered(state: RoomState): boolean {
  if (state.phase !== 'answer') return false;
  const game = get(state);
  if (!game) return false;
  const online = Object.values(state.players).filter((p) => p.online && !p.watching);
  if (online.length === 0) return false;
  const eligible = game.mode === 'split' ? online.filter((p) => p.id !== game.authorId) : online;
  return eligible.length > 0 && eligible.every((p) => ownValue(game.votes, p.id) !== undefined && ownValue(game.guesses ?? {}, p.id) !== undefined);
}

export const hotTakesModule: GameModule<HotTakesGame> = {
  id: 'hot-takes',
  minPlayers: MIN_PLAYERS,
  roundRange: ROUND_RANGE,
  defaultRounds: 5,
  packs: HOT_TAKES_PACK_LIST.map((p) => p.id),
  get, set,
  start(state, actor, options) {
    requireHost(state, actor);
    if (state.phase !== 'town') throw new RoomError('wrong-phase', 'A game is already running.');
    if (options.gameCount !== undefined && options.gameCount !== state.gameCount) {
      throw new RoomError('stale', 'That start was for an earlier game.');
    }
    if (state.gameStates && Object.keys(state.gameStates).length) {
      // impossible in town, but keep the start defensive
    }
    return launch(state, options.mode ?? 'classic', options);
  },
  launch(state, options) {
    return launch(state, options.mode ?? 'classic', options);
  },
  configure,
  advance,
  step,
  act,
  allAnswered, owes,
  skip: advance,
};

export { get as hotTakesGameOf, step as stepHotTakes };
export const minPlayers = MIN_PLAYERS;
export const phaseSeconds = PHASE_SECONDS;
