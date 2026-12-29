import { describe, expect, test } from 'bun:test';
import { CATEGORY_CLASH_PACK_LIST, clashAnswerMatches, clashClueOrder, normalizeClashAnswer } from './category-clash.ts';
import { STACK_TRACE_PACK_LIST } from './stack-trace.ts';
import { gameStateOf } from './game-state.ts';
import { hostStage, playerStage } from './fragments.ts';
import { RoomError, createRoom, join, type CategoryClashGame, type RoomState, type StackTraceGame } from './room-state.ts';
import { advanceCategoryClash, advanceStackTrace, answerCategoryClash, answerStackTrace, configureCategoryClash, configureStackTrace, startCategoryClash, startStackTrace } from './test-games.ts';

const HOST_KEY = 'host-key-0123456789';
const HOST = { hostKey: HOST_KEY };

function room(...names: string[]): RoomState {
  let s = createRoom('TEST', HOST_KEY);
  names.forEach((n, i) => { s = join(s, { id: n.toLowerCase(), name: n, avatar: 'toast-butter', seat: n.toLowerCase() }, i); });
  return s;
}

describe('Category Clash rules', () => {
  test('every pack has category boards and clues with answers', () => {
    expect(CATEGORY_CLASH_PACK_LIST.length).toBeGreaterThanOrEqual(2);
    for (const pack of CATEGORY_CLASH_PACK_LIST) {
      expect(pack.categories.length).toBeGreaterThanOrEqual(3);
      expect(clashClueOrder(pack).length).toBeGreaterThanOrEqual(6);
      for (const clue of clashClueOrder(pack)) {
        expect(clue.value).toBeGreaterThan(0);
        expect(clue.text.length).toBeGreaterThan(5);
        expect(clue.accept.length).toBeGreaterThanOrEqual(1);
        expect(clashAnswerMatches(clue, clue.answer)).toBe(true);
      }
    }
    expect(CATEGORY_CLASH_PACK_LIST.some((p) => p.id === 'team-classics')).toBe(true);
    expect(CATEGORY_CLASH_PACK_LIST.some((p) => p.id === 'spicy')).toBe(true);
  });

  test('answers normalize case, punctuation and articles', () => {
    expect(normalizeClashAnswer('  The   S3! ')).toBe('s3');
    expect(normalizeClashAnswer('Amazon S3')).toBe('amazon s3');
    const clue = clashClueOrder(CATEGORY_CLASH_PACK_LIST[0]!)[0]!;
    expect(clashAnswerMatches(clue, ' the s3 ')).toBe(true);
  });

  test('needs four players, configures wagers and clues, and starts in the Town Hall', () => {
    expect(() => startCategoryClash(room('Ana', 'Ben', 'Cy'), HOST)).toThrow('at least four players');
    let s = startCategoryClash(room('Ana', 'Ben', 'Cy', 'Dee'), HOST);
    expect(s.game).toBe('category-clash');
    expect(s.roomId).toBe('townhall');
    const game = gameStateOf<CategoryClashGame>(s, 'category-clash')!;
    expect(game.wagers).toBe(true);
    expect(game.totalRounds).toBe(6);
    s = configureCategoryClash(s, HOST, { rounds: 3, wagers: false, pack: 'spicy' });
    const configured = gameStateOf<CategoryClashGame>(s, 'category-clash')!;
    expect(configured.totalRounds).toBe(3);
    expect(configured.wagers).toBe(false);
    expect(configured.pack).toBe('spicy');
    expect(() => configureCategoryClash(s, HOST, { rounds: 2 })).toThrow('Pick between 3 and 12');
    expect(() => configureCategoryClash(room('Ana', 'Ben', 'Cy', 'Dee'), HOST, { rounds: 3 })).toThrow('lobby');
  });

  test('fastest correct gets full value, other correct get half, wrong gets nothing', () => {
    let s = startCategoryClash(room('Ana', 'Ben', 'Cy', 'Dee'), HOST, { rounds: 3, wagers: false });
    s = advanceCategoryClash(s, HOST); // prompt
    s = advanceCategoryClash(s, HOST); // answer
    const game = gameStateOf<CategoryClashGame>(s, 'category-clash')!;
    const clue = game.clue!;
    s = answerCategoryClash(s, 'ana', clue.answer, { round: 1, serial: game.serial, wager: 0 }, 1000);
    s = answerCategoryClash(s, 'ben', ` ${clue.answer.toUpperCase()}! `, { round: 1, serial: game.serial, wager: 0 }, 11_500);
    s = answerCategoryClash(s, 'cy', 'definitely wrong', { round: 1, serial: game.serial, wager: 0 }, 1100);
    s = advanceCategoryClash(s, HOST);
    const result = gameStateOf<CategoryClashGame>(s, 'category-clash')!.result!;
    expect(result.correctIds).toEqual(['ana', 'ben']);
    expect(result.fastestId).toBe('ana');
    expect(result.points.ana).toBe(clue.value);
    expect(result.points.ben).toBe(Math.ceil(clue.value / 2));
    expect(result.points.cy).toBeUndefined();
    expect(s.players.ana!.score).toBe(clue.value);
    expect(s.players.ben!.score).toBe(Math.ceil(clue.value / 2));
    expect(s.players.cy!.score).toBe(0);
    expect(hostStage(s)).toContain('Answer:');
    expect(playerStage(s, 'ana')).toContain('Fastest correct');
    expect(playerStage(s, 'cy')).toContain('Not this time');
  });

  test('the final clue wagers win on a correct answer and lose at most the score', () => {
    let s = startCategoryClash(room('Ana', 'Ben', 'Cy', 'Dee'), HOST, { rounds: 3, wagers: true });
    s = advanceCategoryClash(s, HOST); // lobby -> prompt
    for (let round = 1; round <= 3; round++) {
      s = advanceCategoryClash(s, HOST); // prompt -> answer
      const game = gameStateOf<CategoryClashGame>(s, 'category-clash')!;
      const clue = game.clue!;
      const wager = round === 3 ? 500 : 0;
      s = answerCategoryClash(s, 'ana', round === 3 ? clue.answer : 'wrong', { round, serial: game.serial, wager }, 1000);
      s = answerCategoryClash(s, 'ben', round === 3 ? 'wrong' : clue.answer, { round, serial: game.serial, wager: round === 3 ? 500 : 0 }, 1100);
      s = answerCategoryClash(s, 'cy', round === 3 ? clue.answer : 'nope', { round, serial: game.serial, wager: 500 }, 1200);
      if (round === 3) {
        expect(() => answerCategoryClash(s, 'dee', clue.answer, { round, serial: game.serial, wager: 99999 }, 1300)).toThrow('Wager a whole number');
      }
      const benBeforeReveal = s.players.ben!.score;
      s = advanceCategoryClash(s, HOST); // answer -> reveal
      const result = gameStateOf<CategoryClashGame>(s, 'category-clash')!.result!;
      if (round < 3) {
        expect(result.wagerRound).toBe(false);
        expect(result.points.ana).toBeUndefined();
      } else {
        expect(result.wagerRound).toBe(true);
        expect(result.points.ana).toBe(500);
        expect(result.points.ben).toBe(-Math.min(500, benBeforeReveal));
      }
      s = advanceCategoryClash(s, HOST); // reveal -> score
      if (round < 3) s = advanceCategoryClash(s, HOST); // score -> next prompt
    }
    expect(s.phase).toBe('score');
    expect(s.players.ana!.score).toBeGreaterThan(0);
    expect(s.players.ben!.score).toBe(0);
    expect(s.players.cy!.score).toBeGreaterThanOrEqual(0);
    expect(s.players.ana!.score).toBeGreaterThanOrEqual(0);
    expect(s.players.ben!.score).toBeGreaterThanOrEqual(0);
  });

  test('auto-advance finishes a game back in town and records a winner', () => {
    let s = startCategoryClash(room('Ana', 'Ben', 'Cy', 'Dee'), HOST, { rounds: 3, wagers: false });
    s = advanceCategoryClash(s, HOST); // lobby -> prompt
    for (let round = 1; round <= 3; round++) {
      s = advanceCategoryClash(s, HOST); // prompt -> answer
      const game = gameStateOf<CategoryClashGame>(s, 'category-clash')!;
      s = answerCategoryClash(s, 'ana', game.clue!.answer, { round, serial: game.serial, wager: 0 }, 1000);
      s = answerCategoryClash(s, 'ben', game.clue!.answer, { round, serial: game.serial, wager: 0 }, 11_500);
      s = answerCategoryClash(s, 'cy', 'nope', { round, serial: game.serial, wager: 0 }, 1200);
      s = answerCategoryClash(s, 'dee', 'nope', { round, serial: game.serial, wager: 0 }, 1300);
      s = advanceCategoryClash(s, HOST); // answer -> reveal
      s = advanceCategoryClash(s, HOST); // reveal -> score
      s = advanceCategoryClash(s, HOST); // score -> next prompt or town
    }
    expect(s.phase).toBe('town');
    expect(s.sessionGames).toHaveLength(1);
    expect(s.sessionGames![0]!.game).toBe('category-clash');
    expect(s.sessionGames![0]!.winners).toEqual(['ana']);
  });
});

describe('Name That Stack Trace rules', () => {
  test('every pack has four-option error snippets with a correct answer', () => {
    expect(STACK_TRACE_PACK_LIST.length).toBeGreaterThanOrEqual(2);
    for (const pack of STACK_TRACE_PACK_LIST) {
      expect(pack.items.length).toBeGreaterThanOrEqual(12);
      for (const item of pack.items) {
        expect(item.prompt.length).toBeGreaterThan(5);
        expect(item.code.length).toBeGreaterThan(5);
        expect(item.options).toHaveLength(4);
        expect(item.answer).toBeGreaterThanOrEqual(0);
        expect(item.answer).toBeLessThanOrEqual(3);
      }
    }
  });

  test('starts with two players, plays in the library and pays +100 for a correct answer', () => {
    expect(() => startStackTrace(room('Ana'), HOST)).toThrow('at least two players');
    let s = startStackTrace(room('Ana', 'Ben'), HOST);
    expect(s.game).toBe('stack-trace');
    expect(s.roomId).toBe('library');
    expect(gameStateOf<StackTraceGame>(s, 'stack-trace')!.totalRounds).toBe(8);
    s = configureStackTrace(s, HOST, { rounds: 3, pack: 'spicy' });
    expect(gameStateOf<StackTraceGame>(s, 'stack-trace')!.pack).toBe('spicy');
    s = advanceStackTrace(s, HOST);
    s = advanceStackTrace(s, HOST);
    const game = gameStateOf<StackTraceGame>(s, 'stack-trace')!;
    const q = game.question!;
    s = answerStackTrace(s, 'ana', q.answer, { round: 1, serial: game.serial });
    expect(hostStage(s)).toContain('1 of 2 answered');
    expect(playerStage(s, 'ana')).toContain('You picked');
    s = answerStackTrace(s, 'ben', (q.answer + 1) % 4, { round: 1, serial: game.serial });
    expect(hostStage(s)).toContain('2 of 2 answered');
    s = advanceStackTrace(s, HOST);
    expect(gameStateOf<StackTraceGame>(s, 'stack-trace')!.result!.points).toEqual({ ana: 100 });
    expect(hostStage(s)).toContain('stack-error');
    expect(playerStage(s, 'ana')).toContain('You got it!');
    expect(s.players.ana!.score).toBe(100);
  });

  test('auto-advance finishes back in town and logs the winner', () => {
    let s = startStackTrace(room('Ana', 'Ben'), HOST, { rounds: 3 });
    s = advanceStackTrace(s, HOST); // lobby -> prompt
    for (let round = 1; round <= 3; round++) {
      s = advanceStackTrace(s, HOST); // prompt -> answer
      const game = gameStateOf<StackTraceGame>(s, 'stack-trace')!;
      const q = game.question!;
      s = answerStackTrace(s, 'ana', q.answer, { round, serial: game.serial });
      s = answerStackTrace(s, 'ben', (q.answer + 1) % 4, { round, serial: game.serial });
      s = advanceStackTrace(s, HOST); // answer -> reveal
      s = advanceStackTrace(s, HOST); // reveal -> score
      s = advanceStackTrace(s, HOST); // score -> next prompt or town
    }
    expect(s.phase).toBe('town');
    expect(s.sessionGames![0]!.game).toBe('stack-trace');
    expect(s.sessionGames![0]!.winners).toEqual(['ana']);
  });

  test('rejects stale and wrong-phase actions with readable errors', () => {
    let s = startStackTrace(room('Ana', 'Ben'), HOST, { rounds: 3 });
    expect(() => answerStackTrace(s, 'ana', 0)).toThrow(RoomError);
    s = advanceStackTrace(s, HOST);
    expect(() => answerStackTrace(s, 'ana', 0)).toThrow('not open');
    s = advanceStackTrace(s, HOST);
    expect(() => answerStackTrace(s, 'ana', 4, { round: 1 })).toThrow('Pick one of the four');
    expect(() => answerStackTrace(s, 'ana', 0, { round: 9 })).toThrow('earlier trace');
  });
});
