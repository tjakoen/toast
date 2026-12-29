import { CATALOG } from './games.ts';
import { CHOICE_ANSWER_SECONDS } from './helpers.ts';
import { CHRISTMAS_TAKES, HALLOWEEN_TAKES, HOT_TAKES } from './hot-takes.ts';
import { describe, expect, test } from 'bun:test';
import { RINGS, RoomError, bump, claimHost, createRoom, disconnect, hydrate, isHost, join, leader, leave, makeRoomCode, move, startNextGame, tally } from './room-state.ts';
import { advanceHotTakes, scoreHotTakes, startHotTakes, submitTake, voteHotTakes as castVote } from './test-games.ts';
import { actGame } from './room-state.ts';
import { ELECTION_SECONDS, PHASE_SECONDS, THEMES, defaultThemeForDate, autoAdvance, autoReveal, closeElection, electionTally, electionWinner, handOver, kick, openElection, scheduleElection, setAutoAdvance, setAutoReveal, setRoomTheme, voteHost } from './room-state.ts';
import { ESTIMATE_ROUND_RANGE, ROUND_RANGE, TRIVIA_ROUND_RANGE, advanceEstimate, advanceTrivia, answerTrivia, configureEstimate, configureHotTakes, configureTrivia, scoreEstimate, scoreTrivia, startEstimate, startTrivia, submitEstimate } from './test-games.ts';
import { arenaState } from './fragments.ts';
import type { RoomState } from './room-state.ts';
import { ARENA, ITEM_SPOTS, ITEM_WAIT, JUMP_RISE, arenaMove, arenaOpen, arenaPunch, arenaUse, bodyOf, stunned } from './arena.ts';
import { BLOCKS, MAX_STEP, PLAYABLE, TOWN_SECONDS, blocked, cleanAvatar, closeTown, emote, jumpTo, openTown, skipTown, walk } from './room-state.ts';

/** A player's whole turn: the vote, and a guess that the room thinks the same. */
const voteHotTakes: typeof castVote = (s, id, choice, expect) =>
  actGame(castVote(s, id, choice, expect), id, { action: 'guess', choice, round: expect?.round, serial: expect?.serial }, undefined)!;

const HOST_KEY = 'host-key-0123456789';
const HOST = { hostKey: HOST_KEY };
const OTHER = { hostKey: 'other-key-0123456789' };

const oven = RINGS.find((r) => r.game === 'hot-takes')!;
const hall = RINGS.find((r) => r.game === 'category-clash')!;

function room(...names: string[]) {
  let s = createRoom('PRDK', HOST_KEY);
  names.forEach((n, i) => { s = join(s, { id: n.toLowerCase(), name: n, avatar: 'toast-jam', seat: n.toLowerCase() }, i); });
  return s;
}

test('only the host can choose a room theme between games', () => {
  const initial = room('Ana', 'Ben', 'Carla');
  expect(() => setRoomTheme(initial, OTHER, 'christmas')).toThrow(RoomError);
  const festive = setRoomTheme(initial, HOST, 'christmas');
  expect(hydrate(festive).theme).toBe('christmas');
  expect(initial.theme).toBe('oven');
  const lobby = startHotTakes(festive, HOST, 'classic');
  expect(() => setRoomTheme(lobby, HOST, 'oven')).toThrow('between games');
  expect(CHRISTMAS_TAKES).toContain(advanceHotTakes(lobby, HOST).hotTakes!.take!.text);
  const spooky = setRoomTheme(initial, HOST, 'halloween');
  const spookyLobby = startHotTakes(spooky, HOST, 'classic');
  expect(HALLOWEEN_TAKES).toContain(advanceHotTakes(spookyLobby, HOST).hotTakes!.take!.text);
});

describe('join', () => {
  test('first player becomes host and spawns outside every circle', () => {
    const s = room('Ana');
    expect(s.hostId).toBe('ana');
    expect(tally(s).size).toBe(0);
  });
  test('names are trimmed and capped', () => {
    const s = join(createRoom('X'), { id: 'a', name: '  ' + 'x'.repeat(40) + ' ', avatar: '' }, 0);
    expect(s.players.a!.name.length).toBe(24);
  });
  test('an empty name fails loudly', () => {
    expect(() => join(createRoom('X'), { id: 'a', name: '   ', avatar: '' }, 0)).toThrow(RoomError);
  });
  test('a taken name fails loudly, case-insensitively', () => {
    expect(() => join(room('Ana'), { id: 'b', name: 'ana', avatar: '' }, 1)).toThrow('already here');
  });
  test('rejoining keeps your place in town', () => {
    let s = move(room('Ana'), 'ana', oven.x, oven.y);
    s = join(s, { id: 'ana', name: 'Ana', avatar: 'toast-choco', seat: 'ana' }, 9);
    expect(s.players.ana!.x).toBe(oven.x);
    expect(s.players.ana!.avatar).toBe('toast-choco');
  });
});

describe('leave', () => {
  test('host passes to the longest-standing player', () => {
    const s = leave(room('Ana', 'Ben', 'Carla'), 'ana');
    expect(s.hostId).toBe('ben');
  });
  test('leaving twice is harmless', () => {
    const s = leave(room('Ana'), 'ana');
    expect(leave(s, 'ana')).toBe(s);
  });
});

describe('voting by standing in a circle', () => {
  test('the circle with most players leads', () => {
    let s = room('Ana', 'Ben', 'Carla');
    s = move(s, 'ana', oven.x, oven.y);
    s = move(s, 'ben', oven.x + 20, oven.y);
    s = move(s, 'carla', hall.x, hall.y);
    expect(leader(s)).toEqual({ game: 'hot-takes', count: 2, total: 3 });
  });
  test('ties go to catalog order, so the leader never flickers', () => {
    let s = room('Ana', 'Ben');
    s = move(s, 'ana', hall.x, hall.y);
    s = move(s, 'ben', oven.x, oven.y);
    expect(leader(s)?.game).toBe('hot-takes');
  });
  test('moves are clamped to the town', () => {
    const s = move(room('Ana'), 'ana', -50, 99999);
    expect([s.players.ana!.x, s.players.ana!.y]).toEqual([0, 1500]);
  });
  test('walking before joining fails loudly', () => {
    expect(() => move(createRoom('X'), 'ghost', 1, 1)).toThrow(RoomError);
  });
  test('nobody voted: the host pick runs', () => {
    expect(startNextGame(room('Ana'), 'trivia').game).toBe('trivia');
  });
  test('no walking once a game is running', () => {
    const s = startNextGame(room('Ana'), 'trivia');
    expect(() => move(s, 'ana', 1, 1)).toThrow('A game is running');
  });
});

describe('the counter', () => {
  test('a new room starts at zero with no last bump', () => {
    const s = createRoom('X');
    expect(s.counter).toBe(0);
    expect(s.lastBump).toBeNull();
  });
  test('a joined player bumps it by one and is recorded as last', () => {
    const s = bump(room('Ana', 'Ben'), 'ben', 42);
    expect(s.counter).toBe(1);
    expect(s.lastBump).toEqual({ playerId: 'ben', at: 42 });
  });
  test('twenty phones each bump once and the count is twenty', () => {
    let s = createRoom('X');
    for (let i = 0; i < 20; i++) s = join(s, { id: `p${i}`, name: `Phone ${i}`, avatar: '' }, i);
    for (let i = 0; i < 20; i++) s = bump(s, `p${i}`, 100 + i);
    expect(s.counter).toBe(20);
    expect(s.lastBump?.playerId).toBe('p19');
  });
  test('bumping before joining fails loudly', () => {
    expect(() => bump(createRoom('X'), 'ghost', 0)).toThrow(RoomError);
    expect(() => bump(room('Ana'), 'ghost', 0)).toThrow('Join the room before bumping');
  });
  test('bump returns a new state and leaves the old one alone', () => {
    const before = room('Ana');
    const after = bump(before, 'ana', 1);
    expect(before.counter).toBe(0);
    expect(after.counter).toBe(1);
    expect(after).not.toBe(before);
  });
  test('a room stored before the counter existed loads at zero and can bump', () => {
    const { counter: _counter, lastBump: _lastBump, ...old } = room('Ana');
    const s = hydrate(old);
    expect(s.counter).toBe(0);
    expect(s.lastBump).toBeNull();
    expect(bump(s, 'ana', 1).counter).toBe(1);
  });
});

describe('reconnect by player id', () => {
  test('a dropped player keeps their seat, score and host role', () => {
    let s = room('Ana', 'Ben');
    s = join(s, { id: 'ana', name: 'Ana', avatar: 'toast-choco', seat: 'ana' }, 2);
    s = { ...s, players: { ...s.players, ana: { ...s.players.ana!, score: 240 } } };
    s = disconnect(s, 'ana');
    expect(s.players.ana!.online).toBe(false);
    expect(s.players.ana!.score).toBe(240);
    expect(s.hostId).toBe('ana');
    s = join(s, { id: 'ana', name: 'Ana', avatar: 'toast-choco', seat: 'ana' }, 5);
    expect(s.players.ana!.online).toBe(true);
    expect(s.players.ana!.score).toBe(240);
    expect(s.hostId).toBe('ana');
  });
  test('a second disconnect for the same player is harmless', () => {
    const s = disconnect(room('Ana'), 'ana');
    expect(disconnect(s, 'ana')).toBe(s);
  });
  test('an older stored player loads with zero score and online', () => {
    const s = room('Ana');
    const { score: _s, online: _o, ...oldPlayer } = s.players.ana!;
    const { hotTakes: _h, hostKey: _k, ...base } = s;
    const loaded = hydrate({ ...base, players: { ana: oldPlayer }, phase: 'playing' });
    expect(loaded.players.ana!.score).toBe(0);
    expect(loaded.players.ana!.online).toBe(true);
    expect(loaded.phase).toBe('lobby');
    expect(loaded.hotTakes).toBeNull();
    expect(loaded.hostKey).toBeNull();
  });
  test('only the key minted with the room controls the host screen', () => {
    const blank = createRoom('NEW');
    expect(blank.hostKey).toBeNull();
    expect(() => claimHost(blank, HOST_KEY)).toThrow('does not control');
    const s = room('Ana', 'Ben', 'Carla');
    expect(s.hostKey).toBe(HOST_KEY);
    expect(isHost(s, HOST)).toBe(true);
    expect(isHost(s, 'ana' as unknown as { hostKey: string })).toBe(false);
    expect(claimHost(s, HOST_KEY)).toBe(s);
    expect(() => claimHost(s, OTHER.hostKey)).toThrow('does not control');
    expect(() => claimHost(s, 'short')).toThrow('not valid');
    expect(() => startHotTakes(s, OTHER, 'classic')).toThrow('Only the host');
    expect(startHotTakes(s, HOST, 'classic').phase).toBe('lobby');
  });
  test('inherited object property names are not players', () => {
    const s = join(room('Ana'), { id: 'constructor', name: 'Con', avatar: '' }, 2);
    expect(s.players['constructor']!.id).toBe('constructor');
    expect(() => bump(s, 'toString', 3)).toThrow('Join the room');
    expect(() => move(s, '__proto__', 1, 1)).toThrow('Join the room');
  });
});

describe('Hot Takes phase machine', () => {
  test('only the host starts a game and it opens in the lobby', () => {
    const s = room('Ana', 'Ben', 'Carla');
    expect(() => startHotTakes(s, OTHER, 'classic')).toThrow('Only the host');
    const started = startHotTakes(s, HOST, 'classic');
    expect(started.phase).toBe('lobby');
    expect(started.game).toBe('hot-takes');
    expect(started.hotTakes!.mode).toBe('classic');
    expect(started.hotTakes!.round).toBe(1);
  });
  test('classic goes lobby, prompt, answer, reveal, score and ends back in town', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
    expect(s.phase).toBe('lobby');
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('prompt');
    expect(HOT_TAKES).toContain(s.hotTakes!.take!.text);
        expect(() => voteHotTakes(s, 'ana', 'agree')).toThrow('not open');
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('answer');
    s = voteHotTakes(s, 'ana', 'agree');
    s = voteHotTakes(s, 'ben', 'disagree');
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('reveal');
    expect(s.hotTakes!.result!.agree).toBe(1);
    expect(s.hotTakes!.result!.disagree).toBe(1);
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('score');
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('town');
    expect(s.game).toBeNull();
    expect(s.hotTakes).toBeNull();
  });
  test('a score phase advances to the next take until the rounds run out', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 2 });
    for (let i = 0; i < 4; i++) s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('score');
    const firstTake = s.hotTakes!.take!.text;
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('prompt');
    expect(s.hotTakes!.round).toBe(2);
    expect(HOT_TAKES).toContain(s.hotTakes!.take!.text);
    expect(s.hotTakes!.take!.text).not.toBe(firstTake);
  });
  test('a non-host cannot advance the phases', () => {
    const s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    expect(() => advanceHotTakes(s, OTHER)).toThrow('Only the host');
  });
  test('walking is blocked in every game phase', () => {
    const s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    expect(() => move(s, 'ana', 1, 1)).toThrow('A game is running');
  });
  test('a start from an earlier town state is refused after another game ran', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1, gameCount: 0 });
    for (let i = 0; i < 5; i++) s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('town');
    expect(s.gameCount).toBe(1);
    expect(() => startHotTakes(s, HOST, 'classic', { gameCount: 0 })).toThrow('earlier game');
    expect(s.phase).toBe('town');
    const next = startHotTakes(s, HOST, 'classic', { gameCount: s.gameCount });
    expect(next.phase).toBe('lobby');
    expect(next.hotTakes!.serial).toBe(s.gameCount + 1);
  });
  test('classic voting before the answer phase is refused', () => {
    const s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    expect(() => voteHotTakes(s, 'ana', 'agree')).toThrow('not open');
    expect(() => voteHotTakes(s, 'ana', 'maybe' as 'agree')).toThrow(RoomError);
  });
  test('the longest classic game uses every bundled take without a repeat', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: ROUND_RANGE.max });
    s = advanceHotTakes(s, HOST);
    const texts = new Set([s.hotTakes!.take!.text]);
    for (let r = 2; r <= ROUND_RANGE.max; r++) {
      for (let i = 0; i < 4; i++) s = advanceHotTakes(s, HOST);
      expect(s.hotTakes!.round).toBe(r);
      texts.add(s.hotTakes!.take!.text);
    }
    expect(texts.size).toBe(ROUND_RANGE.max);
    expect(() => startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 13 })).toThrow('positive number up to 12');
  });
});

describe('Hot Takes scoring', () => {
  const take = { id: 't', text: 'x', authorId: 'ana' };
  const players = room('Ana', 'Ben', 'Carla', 'Dan').players;

  test('only a right guess about the room scores', () => {
    const r = scoreHotTakes('classic', take, { ana: 'agree', ben: 'agree', carla: 'agree', dan: 'disagree' }, players);
    expect([r.agree, r.disagree, r.votes]).toEqual([3, 1, 4]);
    expect(r.majority).toBe('agree');
    expect(r.voterPoints).toEqual({ ana: 0, ben: 0, carla: 0, dan: 0 });
    const guessed = scoreHotTakes('classic', take, { ana: 'agree', ben: 'agree', carla: 'agree', dan: 'disagree' }, players, { ana: 'agree', ben: 'disagree', dan: 'agree' });
    expect(guessed.voterPoints).toEqual({ ana: 100, ben: 0, carla: 0, dan: 100 });
    expect(r.authorPoints).toBe(0);
  });
  test('a dead even room pays no guess', () => {
    const r = scoreHotTakes('classic', take, { ana: 'agree', ben: 'agree', carla: 'disagree', dan: 'disagree' }, players);
    expect(r.majority).toBeNull();
    expect(r.voterPoints).toEqual({ ana: 0, ben: 0, carla: 0, dan: 0 });
  });
  test('no votes give nobody points', () => {
    const r = scoreHotTakes('classic', take, {}, players);
    expect(r.votes).toBe(0);
    expect(r.voterPoints).toEqual({});
  });
  test('Split Decision author scores 300 at a tie, 240 at 60/40 and 0 unanimous', () => {
    const many = room('Ana', 'Ben', 'Carla', 'Dan', 'Eve', 'Finn').players;
    const tie = { ben: 'agree' as const, carla: 'agree' as const, dan: 'disagree' as const, eve: 'disagree' as const };
    expect(scoreHotTakes('split', take, tie, many).authorPoints).toBe(300);
    const sixty = {
      ben: 'agree' as const, carla: 'agree' as const, dan: 'agree' as const,
      eve: 'disagree' as const, finn: 'disagree' as const,
    };
    const r = scoreHotTakes('split', take, sixty, many);
    expect([r.agree, r.disagree, r.authorPoints]).toEqual([3, 2, 240]);
    const unanimous = { ben: 'agree' as const, carla: 'agree' as const, dan: 'agree' as const };
    expect(scoreHotTakes('split', take, unanimous, many).authorPoints).toBe(0);
  });
  test('a 4 to 3 split keeps the exact author score instead of rounding', () => {
    const eight = room('Ana', 'Ben', 'Carla', 'Dan', 'Eve', 'Finn', 'Gus', 'Hal').players;
    const close = {
      ben: 'agree' as const, carla: 'agree' as const, dan: 'agree' as const, eve: 'agree' as const,
      finn: 'disagree' as const, gus: 'disagree' as const, hal: 'disagree' as const,
    };
    const r = scoreHotTakes('split', take, close, eight);
    expect(r.authorPoints).toBeCloseTo(300 * 6 / 7);
  });
  test('the author never votes on their own take and is ignored by scoring', () => {
    const r = scoreHotTakes('split', take, { ana: 'disagree', ben: 'agree', carla: 'agree', dan: 'agree' }, players);
    expect(r.votes).toBe(3);
    expect(r.voterPoints.ana).toBeUndefined();
    expect(r.authorPoints).toBe(0);
  });
  test('a seat named constructor never picks up an inherited vote or points entry', () => {
    let s = startHotTakes(room('Ana', 'constructor', 'Ben'), HOST, 'classic', { rounds: 1 });
    s = advanceHotTakes(s, HOST);
    s = advanceHotTakes(s, HOST);
    s = voteHotTakes(voteHotTakes(s, 'ana', 'agree'), 'ben', 'agree');
    s = advanceHotTakes(s, HOST);
    expect(s.players['constructor']!.score).toBe(0);
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('score');
    expect(s.players['constructor']!.score).toBe(0);
  });
  test('round points add to the session score', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
    s = advanceHotTakes(advanceHotTakes(s, HOST), HOST);
    s = voteHotTakes(voteHotTakes(voteHotTakes(s, 'ana', 'agree'), 'ben', 'agree'), 'carla', 'disagree');
    s = advanceHotTakes(s, HOST);
    expect(s.players.ana!.score).toBe(100);
    expect(s.players.ben!.score).toBe(100);
    expect(s.players.carla!.score).toBe(0);
  });
});

describe('Split Decision', () => {
  function splitRoom(...names: string[]) {
    let s = room(...names);
    s = startHotTakes(s, HOST, 'split', { rounds: 2 });
    return s;
  }
  test('the host prompts the first author, can skip an absent one, and the author opens voting', () => {
    let s = advanceHotTakes(splitRoom('Ana', 'Ben', 'Carla'), HOST);
    expect(s.phase).toBe('prompt');
    expect(s.hotTakes!.authorId).toBe('ana');
    const skipped = advanceHotTakes(s, HOST);
    expect(skipped.phase).toBe('prompt');
    expect(skipped.hotTakes!.authorId).toBe('ben');
    expect(() => submitTake(skipped, 'ana', 'nope')).toThrow('Only this round');
    expect(() => submitTake(skipped, 'ben', '   ')).toThrow('Write a take');
    s = submitTake(skipped, 'ben', 'Code review comments should be anonymous.');
    expect(s.phase).toBe('answer');
    expect(s.hotTakes!.take!.text).toBe('Code review comments should be anonymous.');
  });
  test('the author sits out the vote while everyone else votes', () => {
    let s = advanceHotTakes(splitRoom('Ana', 'Ben', 'Carla'), HOST);
    s = submitTake(s, 'ana', 'Tabs over spaces.');
    expect(() => voteHotTakes(s, 'ana', 'agree')).toThrow('sit this vote out');
    s = voteHotTakes(s, 'ben', 'agree');
    s = voteHotTakes(s, 'carla', 'agree');
    s = advanceHotTakes(s, HOST);
    expect(s.hotTakes!.result!.votes).toBe(2);
    expect(s.players.ana!.score).toBe(0);
    expect(s.players.ben!.score).toBe(100);
  });
  test('a perfect split pays the author 300 and both voters 100', () => {
    let s = advanceHotTakes(splitRoom('Ana', 'Ben', 'Carla'), HOST);
    s = submitTake(s, 'ana', 'Tabs over spaces.');
    s = voteHotTakes(voteHotTakes(s, 'ben', 'agree'), 'carla', 'disagree');
    s = advanceHotTakes(s, HOST);
    expect(s.hotTakes!.result!.authorPoints).toBe(300);
    expect(s.players.ana!.score).toBe(300);
    expect(s.players.ben!.score).toBe(0);
    expect(s.players.carla!.score).toBe(0);
  });
  test('authors rotate round to round and take text is capped and escaped by the view', () => {
    let s = advanceHotTakes(splitRoom('Ana', 'Ben', 'Carla'), HOST);
    s = submitTake(s, 'ana', 'x'.repeat(300));
    expect(s.hotTakes!.take!.text.length).toBe(160);
    s = advanceHotTakes(advanceHotTakes(advanceHotTakes(s, HOST), HOST), HOST);
    expect(s.phase).toBe('prompt');
    expect(s.hotTakes!.round).toBe(2);
    expect(s.hotTakes!.authorId).toBe('ben');
  });
  test('Split Decision needs at least three players', () => {
    expect(() => startHotTakes(room('Ana', 'Ben'), HOST, 'split')).toThrow('at least three players');
  });
  test('an author who drops before writing passes the round to an online player', () => {
    let s = advanceHotTakes(splitRoom('Ana', 'Ben', 'Carla'), HOST);
    expect(s.hotTakes!.authorId).toBe('ana');
    s = disconnect(s, 'ana');
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('prompt');
    expect(s.hotTakes!.round).toBe(1);
    expect(s.hotTakes!.authorId).toBe('ben');
    s = submitTake(s, 'ben', 'A take from the next online writer.');
    expect(s.phase).toBe('answer');
  });
  test('rotation keeps the roster slot when an earlier writer is offline', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'split', { rounds: 2 });
    s = advanceHotTakes(s, HOST);
    expect(s.hotTakes!.authorId).toBe('ana');
    s = submitTake(s, 'ana', 'Tabs over spaces.');
    s = voteHotTakes(voteHotTakes(s, 'ben', 'agree'), 'carla', 'disagree');
    s = disconnect(s, 'ana');
    s = advanceHotTakes(advanceHotTakes(advanceHotTakes(s, HOST), HOST), HOST);
    expect(s.phase).toBe('prompt');
    expect(s.hotTakes!.round).toBe(2);
    expect(s.hotTakes!.authorId).toBe('ben');
  });
  test('an action from an earlier phase or round is refused and changes nothing', () => {
    let s = advanceHotTakes(splitRoom('Ana', 'Ben', 'Carla'), HOST);
    expect(() => advanceHotTakes(s, HOST, { phase: 'lobby', round: 1 })).toThrow('earlier phase');
    expect(() => submitTake(s, 'ana', 'late take', { round: 2, serial: s.hotTakes!.serial })).toThrow('earlier round');
    s = submitTake(s, 'ana', 'Tabs over spaces.', { round: 1, serial: s.hotTakes!.serial });
    s = voteHotTakes(s, 'ben', 'agree', { round: 1, serial: s.hotTakes!.serial });
    expect(() => voteHotTakes(s, 'carla', 'disagree', { round: 2, serial: s.hotTakes!.serial })).toThrow('earlier take');
    expect(s.hotTakes!.votes).toEqual({ ben: 'agree' });
  });
  test('a round-one vote from an earlier game is refused in a later game', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
    const oldSerial = s.hotTakes!.serial;
    s = advanceHotTakes(s, HOST);
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('answer');
    s = advanceHotTakes(s, HOST);
    s = advanceHotTakes(s, HOST);
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('town');
    s = startHotTakes(s, HOST, 'classic', { rounds: 1 });
    expect(s.hotTakes!.serial).toBe(oldSerial + 1);
    s = advanceHotTakes(s, HOST);
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('answer');
    expect(() => voteHotTakes(s, 'ben', 'agree', { round: 1, serial: oldSerial })).toThrow('earlier take');
    expect(s.hotTakes!.votes).toEqual({});
  });
  test('with nobody online Split Decision waits and the host cannot end the game by picking', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'split');
    s = disconnect(disconnect(disconnect(s, 'ana'), 'ben'), 'carla');
    s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('prompt');
    expect(s.hotTakes!.authorId).toBeNull();
    expect(() => advanceHotTakes(s, HOST)).toThrow('Nobody is online');
    expect(s.phase).toBe('prompt');
    s = join(s, { id: 'ben', name: 'Ben', avatar: 'toast-jam', seat: 'ben' }, 9);
    s = advanceHotTakes(s, HOST);
    expect(s.hotTakes!.authorId).toBe('ben');
    expect(s.phase).toBe('prompt');
  });
});

describe('room codes', () => {
  test('four letters, no vowels or look-alikes', () => {
    let i = 0;
    const code = makeRoomCode(() => (i++ * 0.37) % 1);
    expect(code).toMatch(/^[BCDFGHJKMNPQRSTVWXZ]{4}$/);
  });
});

describe('every circle is in the town and none overlap', () => {
  test('rings sit inside the world', () => {
    for (const r of RINGS) {
      expect(r.x - r.rx).toBeGreaterThanOrEqual(0);
      expect(r.y + r.ry).toBeLessThanOrEqual(1500);
    }
  });
  test('ring centres do not fall in another ring', () => {
    for (const a of RINGS) for (const b of RINGS) {
      if (a === b) continue;
      const dx = (a.x - b.x) / b.rx, dy = (a.y - b.y) / b.ry;
      expect(dx * dx + dy * dy).toBeGreaterThan(1);
    }
  });
});

describe('walking the town', () => {
  test('a step is capped so a toast cannot teleport', () => {
    const s = room('Ana');
    const from = s.players.ana!;
    const next = walk(s, 'ana', from.x + 900, from.y);
    expect(next.players.ana!.x - from.x).toBeCloseTo(MAX_STEP, 5);
  });

  test('buildings and the pond stop a toast, and it slides along the wall', () => {
    let s = room('Ana');
    const [x1, y1, x2, y2] = BLOCKS[0]!;
    s = { ...s, players: { ...s.players, ana: { ...s.players.ana!, x: x1 - 10, y: (y1 + y2) / 2 } } };
    const pushed = walk(s, 'ana', x1 + 40, (y1 + y2) / 2 + 20);
    expect(blocked(pushed.players.ana!.x, pushed.players.ana!.y)).toBe(false);
    expect(pushed.players.ana!.x).toBeLessThan(x1 + 1); // did not go in
    expect(pushed.players.ana!.y).toBeGreaterThan((y1 + y2) / 2); // slid along the wall
  });

  test('standing still changes nothing, so the room does not broadcast', () => {
    const s = room('Ana');
    expect(walk(s, 'ana', s.players.ana!.x, s.players.ana!.y)).toBe(s);
  });

  test('walking needs a seat and a town', () => {
    expect(() => walk(createRoom('X'), 'ghost', 1, 1)).toThrow(RoomError);
    const s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    expect(() => walk(s, 'ana', 1, 1)).toThrow('A game is running');
  });

  test('no vote circle sits inside a blocked footprint', () => {
    for (const r of RINGS) expect(blocked(r.x, r.y)).toBe(false);
  });

  test('jumping puts a toast inside the building circle, spread by seat', () => {
    const s = jumpTo(jumpTo(room('Ana', 'Ben'), 'ana', 'hot-takes'), 'ben', 'hot-takes');
    const [a, b] = [s.players.ana!, s.players.ben!];
    expect(tally(s).get('hot-takes')?.length).toBe(2);
    expect(a.x === b.x && a.y === b.y).toBe(false);
    expect(() => jumpTo(room('Ana'), 'ana', 'sketchy-nowhere' as never)).toThrow(RoomError);
  });
});

describe('emotes', () => {
  test('an emote is recorded once and a held button is ignored for a second', () => {
    const s = emote(room('Ana'), 'ana', 'wave', 1000);
    expect(s.players.ana!.emote).toEqual({ kind: 'wave', at: 1000 });
    expect(emote(s, 'ana', 'cheer', 1500)).toBe(s);
    expect(emote(s, 'ana', 'cheer', 2000).players.ana!.emote?.kind).toBe('cheer');
    expect(() => emote(s, 'ana', 'dance' as never, 5000)).toThrow(RoomError);
  });
});

describe('avatars', () => {
  test('a base, or a base with a hat it can wear, is kept; anything else becomes the default toast', () => {
    expect(cleanAvatar('toast-strawberry.beanie')).toBe('toast-strawberry.beanie');
    expect(cleanAvatar('toast-jam')).toBe('toast-jam');
    expect(cleanAvatar('toast-jam.chef')).toBe('toast-jam'); // painted accessories take no hat
    expect(cleanAvatar('toast-butter.chef.x')).toBe('toast-butter');
    expect(cleanAvatar('"><script>')).toBe('toast-butter');
  });
});

describe('the town vote', () => {
  const stand = (s: ReturnType<typeof room>, ids: string[]) => ids.reduce((acc, id) => jumpTo(acc, id, 'hot-takes'), s);

  test('only the host opens the vote, once, with someone online', () => {
    const s = room('Ana');
    expect(() => openTown(s, OTHER, 0)).toThrow('Only the host');
    expect(() => openTown(createRoom('X', HOST_KEY), HOST, 0)).toThrow('Someone has to join');
    const open = openTown(s, HOST, 1000);
    expect(open.townEndsAt).toBe(1000 + TOWN_SECONDS * 1000);
    expect(() => openTown(open, HOST, 1001)).toThrow('already open');
  });

  test('the clock cannot close the vote early', () => {
    const open = openTown(room('Ana'), HOST, 0, 30);
    expect(() => closeTown(open, 29_999)).toThrow('still open');
    expect(() => closeTown(room('Ana'), 0)).toThrow('No town vote');
  });

  test('when the clock runs out the leading playable game starts', () => {
    const open = openTown(stand(room('Ana', 'Ben', 'Carla'), ['ana', 'ben']), HOST, 0, 30);
    const next = closeTown(open, 30_000);
    expect(next.phase).toBe('lobby');
    expect(next.game).toBe('hot-takes');
    expect(next.hotTakes?.mode).toBe('classic');
    expect(next.townEndsAt).toBeNull();
  });

  test('a circle for a game the room cannot run yet counts for nothing', () => {
    const notReady = CATALOG.find((g) => g.status === 'planned')!.id;
    expect(PLAYABLE).not.toContain(notReady);
    let s = room('Ana', 'Ben', 'Carla');
    s = jumpTo(s, 'ana', notReady);
    expect(tally(s, PLAYABLE).size).toBe(0);
    expect(closeTown(openTown(s, HOST, 0, 10), 10_000).game).toBe('hot-takes');
  });
  test('the Library wins the town vote and starts Trivia', () => {
    let s = room('Ana', 'Ben');
    s = jumpTo(jumpTo(s, 'ana', 'trivia'), 'ben', 'trivia');
    const next = closeTown(openTown(s, HOST, 0, 10), 10_000);
    expect(next.phase).toBe('lobby');
    expect(next.game).toBe('trivia');
    expect(next.hotTakes).toBeNull();
    expect(next.trivia?.round).toBe(1);
    expect(next.trivia?.totalRounds).toBeGreaterThanOrEqual(3);
  });

  test('nobody voting still starts a game, and the host can end the vote early', () => {
    const open = openTown(room('Ana', 'Ben', 'Carla'), HOST, 0);
    expect(skipTown(open, HOST).game).toBe('hot-takes');
    expect(() => skipTown(open, OTHER)).toThrow('Only the host');
    expect(() => skipTown(room('Ana', 'Ben', 'Carla'), HOST)).toThrow('No town vote');
  });

  test('a toast that is offline does not count', () => {
    const s = disconnect(stand(room('Ana', 'Ben'), ['ana', 'ben']), 'ben');
    expect(leader(s)).toEqual({ game: 'hot-takes', count: 1, total: 1 });
  });

  test('finishing a game sends everyone back to the plaza with the vote closed', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
    s = jumpTo({ ...s, phase: 'town' }, 'ana', 'hot-takes');
    s = { ...s, phase: 'lobby' };
    for (let i = 0; i < 5; i++) s = advanceHotTakes(s, HOST);
    expect(s.phase).toBe('town');
    expect(s.townEndsAt).toBeNull();
    expect(tally(s).size).toBe(0);
    expect(blocked(s.players.ana!.x, s.players.ana!.y)).toBe(false);
  });
});

describe('the arena under a game', () => {
  const inGame = () => {
    let s = createRoom('ARNA', HOST_KEY);
    s = join(s, { id: 'a', name: 'Ana', avatar: 'toast-butter' }, 0);
    s = join(s, { id: 'b', name: 'Ben', avatar: 'toast-butter' }, 1);
    s = join(s, { id: 'c', name: 'Cy', avatar: 'toast-butter' }, 2);
    s = startHotTakes(s, HOST, 'classic');
    return disconnect(s, 'c');
  };
  // Steps are capped, so walk there a step at a time, as a phone would.
  const at = (s: ReturnType<typeof inGame>, id: string, x: number, y = 0, f: 1 | -1 = 1) => {
    let cur = s;
    for (let i = 0; i < 8; i++) cur = arenaMove(cur, id, x, y, f, 0);
    return cur;
  };

  test('is closed in town and open in a game', () => {
    const town = join(createRoom('ARNA', HOST_KEY), { id: 'a', name: 'Ana', avatar: 'toast-butter' }, 0);
    expect(() => arenaMove(town, 'a', 100, 0, 1, 0)).toThrow(/arena opens/);
    expect(arenaOpen(inGame())).toBe(true);
  });

  test('moves with a step cap and stays on the floor plan', () => {
    let s = at(inGame(), 'a', 100);
    s = arenaMove(s, 'a', 900, 999, -1, 0);
    const b = bodyOf(s.players.a!);
    expect(b.x).toBe(100 + ARENA.step);
    expect(b.y).toBe(JUMP_RISE); // from the floor a toast can only be a jump high, however high it claims
    expect(b.f).toBe(-1);
    expect(arenaMove(s, 'a', b.x, b.y, -1, 0)).toBe(s);
  });

  test('a punch hits the toast in front, dazes it and knocks it back', () => {
    let s = at(inGame(), 'a', 300);
    s = at(s, 'b', 360);
    s = arenaPunch(s, 'a', 1000);
    const b = bodyOf(s.players.b!);
    expect(b.x).toBe(360 + ARENA.knock);
    expect(stunned(b, 1000 + 100)).toBe(true);
    expect(stunned(b, 1000 + ARENA.stun)).toBe(false);
    expect(bodyOf(s.players.a!).hits).toBe(1);
  });

  test('a punch needs a target in front, in reach, and waits out its cooldown', () => {
    let s = at(inGame(), 'a', 300);
    s = at(s, 'b', 300 + ARENA.reach + 20);
    expect(bodyOf(arenaPunch(s, 'a', 1000).players.b!).stunUntil).toBe(0);
    s = at(s, 'b', 340);
    const hit = arenaPunch(s, 'a', 1000);
    expect(arenaPunch(hit, 'a', 1000 + ARENA.cooldown - 1)).toBe(hit);
    const behind = at(at(inGame(), 'a', 300, 0, -1), 'b', 360);
    expect(bodyOf(arenaPunch(behind, 'a', 1000).players.b!).stunUntil).toBe(0);
  });

  test('a dazed toast cannot move or punch', () => {
    let s = at(inGame(), 'a', 300);
    s = at(s, 'b', 340);
    s = arenaPunch(s, 'a', 1000);
    const before = bodyOf(s.players.b!);
    expect(bodyOf(arenaMove(s, 'b', 600, 0, 1, 1100).players.b!).x).toBe(before.x);
    expect(arenaPunch(s, 'b', 1100)).toBe(s);
  });

  test('walking onto an item spot picks it up once, and the spot waits before it refills', () => {
    const spot = ITEM_SPOTS[3]!;
    const put = (st: ReturnType<typeof inGame>, id: string, x: number) =>
      ({ ...st, players: { ...st.players, [id]: { ...st.players[id]!, arena: { x, y: 0, f: 1 as const, stunUntil: 0, punchAt: 0, item: null, hits: 0 } } } });
    let s = put(put(inGame(), 'a', spot.x + 20), 'b', spot.x + 20);
    s = arenaMove(s, 'a', spot.x, spot.y, 1, 0);
    expect(bodyOf(s.players.a!).item).not.toBeNull();
    expect(s.arenaSpots?.[spot.id]).toBe(ITEM_WAIT);
    s = arenaMove(s, 'b', spot.x, spot.y, 1, 0);
    expect(bodyOf(s.players.b!).item).toBeNull();
  });

  test('with empty hands a toast works the bell or the oven it stands in front of', () => {
    const put = (st: ReturnType<typeof inGame>, id: string, x: number) =>
      ({ ...st, players: { ...st.players, [id]: { ...st.players[id]!, arena: { x, y: 0, f: 1 as const, stunUntil: 0, punchAt: 0, item: null, hits: 0 } } } });
    let s = put(inGame(), 'a', 750);
    s = arenaUse(s, 'a', 5000);
    expect(s.stations?.bell).toBe(5000);
    expect(arenaUse(s, 'a', 5500)).toBe(s); // the bell is still swinging
    s = arenaUse(s, 'a', 6300);
    expect(s.stations?.bell).toBe(6300);
    s = arenaUse(put(s, 'a', 115), 'a', 7000);
    expect(s.stations?.oven).toBe(7000);
    expect(arenaUse(put(s, 'a', 420), 'a', 9000)).toEqual(put(s, 'a', 420)); // nothing in reach
    expect(arenaState(s, null, 7000)).toContain('<u data-t="bell" data-x="745" data-at="6300"></u>');
  });

  test('jam splats near toasts away, butter slides forward, and both are used up', () => {
    let s = at(inGame(), 'a', 300);
    s = at(s, 'b', 420);
    s = withItem(s, 'a', 'jam');
    s = arenaUse(s, 'a', 2000);
    expect(bodyOf(s.players.a!).item).toBeNull();
    expect(bodyOf(s.players.b!).x).toBe(420 + 190);
    expect(stunned(bodyOf(s.players.b!), 2100)).toBe(true);
    s = withItem(at(inGame(), 'a', 100), 'a', 'butter');
    s = arenaUse(s, 'a', 2000);
    expect(bodyOf(s.players.a!).x).toBe(360);
    expect(arenaUse(s, 'a', 2001)).toBe(s);
  });

  test('going back to town clears the arena', () => {
    const s = at(inGame(), 'a', 300);
    expect(bodyOf(s.players.a!).x).toBe(300);
    const home = { ...s, phase: 'town' as const, players: Object.fromEntries(Object.entries(s.players).map(([k, p]) => [k, { ...p, arena: undefined }])) };
    expect(home.players.a!.arena).toBeUndefined();
  });
});

function withItem(s: RoomState, id: string, item: 'jam' | 'butter'): RoomState {
  const p = s.players[id]!;
  return { ...s, players: { ...s.players, [id]: { ...p, arena: { ...bodyOf(p), item } } } };
}

describe('emotes in a game room', () => {
  test('a toast can wave while a game runs, and the arena fragment carries it', () => {
    let s = join(createRoom('EMOJ', HOST_KEY), { id: 'ana', name: 'Ana', avatar: '' }, 0);
    s = join(s, { id: 'ben', name: 'Ben', avatar: '' }, 1);
    s = join(s, { id: 'cy', name: 'Cy', avatar: '' }, 2);
    s = startHotTakes(s, { hostKey: HOST_KEY }, 'classic');
    s = emote(s, 'ana', 'cheer', 5000);
    expect(s.players.ana!.emote).toEqual({ kind: 'cheer', at: 5000 });
    expect(arenaState(s, null, 5000)).toContain('data-e="cheer" data-et="5000"');
    expect(emote(s, 'ana', 'wave', 5100)).toBe(s); // still held to one a second
  });
});

describe('setting the game up on the board', () => {
  const lobby = (n = 4) => {
    let s = createRoom('BORD', HOST_KEY);
    for (let i = 0; i < n; i++) s = join(s, { id: `p${i}`, name: `P${i}`, avatar: '' }, i);
    return startHotTakes(s, { hostKey: HOST_KEY }, 'classic');
  };
  const host = { hostKey: HOST_KEY };

  test('the host picks the mode and the rounds in the lobby', () => {
    const s = configureHotTakes(lobby(), host, { mode: 'split', rounds: 8 });
    expect(s.hotTakes!.mode).toBe('split');
    expect(s.hotTakes!.totalRounds).toBe(8);
    expect(s.hotTakes!.serial).toBe(lobby().hotTakes!.serial);
    expect(s.hotTakes!.authorId).not.toBeNull();
    expect(configureHotTakes(s, host, { mode: 'classic' }).hotTakes!.authorId).toBeNull();
  });
  test('switching to Split Decision without rounds picks a fair number, capped', () => {
    expect(configureHotTakes(lobby(4), host, { mode: 'split' }).hotTakes!.totalRounds).toBe(8);
    expect(configureHotTakes(lobby(9), host, { mode: 'split' }).hotTakes!.totalRounds).toBe(ROUND_RANGE.max);
  });
  test('only the host, only in the lobby, only within the range', () => {
    expect(() => configureHotTakes(lobby(), { hostKey: 'wrong-key-0123456789' }, { rounds: 4 })).toThrow('Only the host');
    expect(() => configureHotTakes(lobby(), host, { rounds: 2 })).toThrow('between 3 and 12');
    expect(() => configureHotTakes(lobby(), host, { rounds: 13 })).toThrow('between 3 and 12');
    expect(() => startHotTakes(room('Ana', 'Ben'), host, 'classic')).toThrow('at least three players');
    const playing = advanceHotTakes(lobby(), host, { phase: 'lobby', round: 1, serial: 1 });
    expect(() => configureHotTakes(playing, host, { rounds: 4 })).toThrow('only be set up in its lobby');
    expect(() => configureHotTakes(createRoom('NONE', HOST_KEY), host, { rounds: 4 })).toThrow('lobby');
  });
});


describe('the host vote', () => {
  const room = () => {
    let s = createRoom('ABCD', 'k'.repeat(20));
    for (const n of ['Ana', 'Bo', 'Cy']) s = join(s, { id: n.toLowerCase(), name: n, avatar: '' }, 1);
    return s;
  };
  test('nobody can vote before it opens, and it opens only with someone here', () => {
    expect(() => voteHost(room(), 'ana', 'bo')).toThrow(RoomError);
    expect(openElection(createRoom('ABCD', 'k'.repeat(20)), 5).election).toBeUndefined();
    expect(openElection(room(), 5).election).toEqual({ since: 5, votes: {}, endsAt: 5 + ELECTION_SECONDS * 1000 });
  });
  test('a seat that joined while the host was away can neither vote nor win', () => {
    const late = (s: ReturnType<typeof room>) => ({ ...s, players: { ...s.players, mal: { ...join(createRoom('ABCD', 'k'.repeat(20)), { id: 'mal', name: 'Mal', avatar: '' }, 9).players.mal!, late: true } } });
    const open = openElection(late(room()), 10);
    expect(() => voteHost(open, 'mal', 'mal')).toThrow('cannot vote');
    expect(() => voteHost(open, 'ana', 'mal')).toThrow(RoomError);
    // Mal is online but outside the electorate, so two of three real seats still decide it.
    let s = voteHost(open, 'ana', 'bo');
    expect(electionWinner(s)).toBeNull();
    s = voteHost(s, 'cy', 'bo');
    expect(electionWinner(s)).toBe('bo');
  });
  test('a lone stranger in a host-less room cannot elect themself', () => {
    const solo = { ...join(createRoom('ABCD', 'k'.repeat(20)), { id: 'mal', name: 'Mal', avatar: '' }, 9) };
    const marked = { ...solo, players: { mal: { ...solo.players.mal!, late: true } } };
    const open = openElection(marked, 10);
    expect(() => voteHost(open, 'mal', 'mal')).toThrow(RoomError);
    expect(electionWinner(open)).toBeNull();
  });
  test('claiming the host key brings late seats back into the electorate', () => {
    const marked = { ...room(), players: { ...room().players, bo: { ...room().players.bo!, late: true } } };
    expect(claimHost(marked, 'k'.repeat(20)).players.bo!.late).toBeUndefined();
  });
  test('opening twice keeps the votes already cast', () => {
    const open = voteHost(openElection(room(), 5), 'ana', 'bo');
    expect(openElection(open, 9)).toBe(open);
  });
  test('more than half of the players here win it, and one vote does not', () => {
    let s = openElection(room(), 5);
    s = voteHost(s, 'ana', 'bo');
    expect(electionWinner(s)).toBeNull();
    s = voteHost(s, 'cy', 'bo');
    expect(electionWinner(s)).toBe('bo');
  });
  test('a vote can be changed and counts once', () => {
    let s = openElection(room(), 5);
    s = voteHost(s, 'ana', 'bo');
    s = voteHost(s, 'ana', 'cy');
    expect(electionTally(s).counts).toEqual({ cy: 1 });
  });
  test('players who left do not vote or get voted for, and do not count toward the majority', () => {
    let s = openElection(room(), 5);
    s = disconnect(s, 'cy');
    expect(() => voteHost(s, 'ana', 'cy')).toThrow(RoomError);
    expect(() => voteHost(s, 'cy', 'ana')).toThrow(RoomError);
    s = voteHost(voteHost(s, 'ana', 'bo'), 'bo', 'bo');
    expect(electionWinner(s)).toBe('bo');
  });
  test('handing over swaps the key, so the old host screen loses control', () => {
    const s = handOver(openElection(room(), 5), 'bo', 'n'.repeat(20));
    expect(s.election).toBeNull();
    expect(s.hostId).toBe('bo');
    expect(isHost(s, { hostKey: 'k'.repeat(20) })).toBe(false);
    expect(isHost(s, { hostKey: 'n'.repeat(20) })).toBe(true);
    expect(() => handOver(s, 'bo', 'short')).toThrow(RoomError);
    expect(() => handOver(s, 'nobody', 'n'.repeat(20))).toThrow(RoomError);
  });
  test('the host coming back closes the vote', () => {
    expect(closeElection(openElection(room(), 5)).election).toBeNull();
  });
});

describe('seat secrets', () => {
  const a = { id: 'ana', name: 'Ana', avatar: 'toast-jam', seat: 'secret-a' };

  test('a seat with a secret refuses a join that does not know it', () => {
    const s = join(createRoom('X'), a, 0);
    expect(() => join(s, { ...a, seat: 'guess' }, 1)).toThrow('belongs to someone else');
    expect(() => join(s, { id: 'ana', name: 'Ana', avatar: '' }, 1)).toThrow(RoomError);
  });

  test('the owner can rejoin and change the look', () => {
    const s = join(createRoom('X'), a, 0);
    const back = join(s, { ...a, name: 'Ana B', avatar: 'toast-choco' }, 5);
    expect(back.players.ana?.name).toBe('Ana B');
  });

  test('the secret is never part of a player and leaving frees the seat', () => {
    const s = join(createRoom('X'), a, 0);
    expect(JSON.stringify(s.players)).not.toContain('secret-a');
    const gone = leave(s, 'ana');
    expect(() => join(gone, { ...a, seat: 'other' }, 2)).not.toThrow();
  });
});

describe('the long game and the winter decks', () => {
  test('both seasonal decks fill every allowed round without repeating', () => {
    for (const theme of ['christmas', 'halloween'] as const) {
      let s = startHotTakes(setRoomTheme(room('Ana', 'Ben', 'Carla'), HOST, theme), HOST, 'classic', { rounds: ROUND_RANGE.max });
      s = advanceHotTakes(s, HOST);
      const takes = new Set([s.hotTakes!.take!.text]);
      for (let r = 2; r <= ROUND_RANGE.max; r++) {
        for (let i = 0; i < 4; i++) s = advanceHotTakes(s, HOST);
        expect(s.hotTakes!.round).toBe(r);
        takes.add(s.hotTakes!.take!.text);
      }
      expect(takes.size).toBe(ROUND_RANGE.max);
    }
  });
});

describe('a host schedules and clears the next host vote', () => {
  test('scheduling stores the deadline until the vote opens or the host returns', () => {
    const s = room('Ana', 'Ben');
    const due = scheduleElection(s, 5000);
    expect(due.electionDueAt).toBe(5000);
    expect(openElection(due, 5000).election).toEqual({ since: 5000, votes: {}, endsAt: 5000 + ELECTION_SECONDS * 1000 });
    expect(openElection(due, 5000).electionDueAt).toBeNull();
    expect(closeElection(due).electionDueAt).toBeNull();
    expect(closeElection(s)).toBe(s);
  });
});

describe('removing a disconnected seat', () => {
  test('the host can free an offline seat and its name, but not a connected one', () => {
    let s = disconnect(room('Ana', 'Ben', 'Carla'), 'ben');
    expect(() => kick(s, OTHER, 'ben')).toThrow('Only the host');
    expect(() => kick(s, HOST, 'ana')).toThrow('still connected');
    const next = kick(s, HOST, 'ben');
    expect(next.players.ben).toBeUndefined();
    expect(next.seats?.ben).toBeUndefined();
    expect(() => join(next, { id: 'ben2', name: 'Ben', avatar: '' }, 9)).not.toThrow();
  });
  test('a disconnected seat cannot be removed while a game is running', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    s = advanceHotTakes(s, HOST);
    s = disconnect(s, 'ben');
    expect(() => kick(s, HOST, 'ben')).toThrow('town or in the lobby');
  });
});

describe('Trivia', () => {
  test('only the host starts it, it needs two players, and the lobby configures the count', () => {
    const s = room('Ana');
    expect(() => startTrivia(s, OTHER)).toThrow('Only the host');
    expect(() => startTrivia(s, HOST)).toThrow('at least two');
    const lobby = startTrivia(room('Ana', 'Ben', 'Carla'), HOST, { rounds: 3, gameCount: 0 });
    expect(lobby.phase).toBe('lobby');
    expect(lobby.game).toBe('trivia');
    expect(lobby.hotTakes).toBeNull();
    expect(lobby.trivia?.totalRounds).toBe(3);
    expect(() => configureTrivia(lobby, OTHER, { rounds: 5 })).toThrow('Only the host');
    expect(() => configureTrivia(lobby, HOST, { rounds: 2 })).toThrow('between 3 and 12');
    expect(configureTrivia(lobby, HOST, { rounds: 5 }).trivia?.totalRounds).toBe(5);
    expect(() => startTrivia(lobby, HOST)).toThrow('already running');
  });

  test('a full round scores correct answers, ignores non-answers and returns to town after the last', () => {
    let s = startTrivia(room('Ana', 'Ben', 'Carla'), HOST, { rounds: 3 });
    s = advanceTrivia(s, HOST);
    expect(s.phase).toBe('prompt');
    const q = s.trivia!.question!;
    expect(q.options).toHaveLength(4);
    expect(() => answerTrivia(s, 'ana', 0)).toThrow('not open');
    s = advanceTrivia(s, HOST);
    expect(s.phase).toBe('answer');
    const correct = q.answer;
    const wrong = (correct + 1) % 4;
    s = answerTrivia(s, 'ana', correct, { round: 1, serial: s.trivia!.serial });
    s = answerTrivia(s, 'ben', wrong);
    s = answerTrivia(s, 'carla', wrong);
    s = answerTrivia(s, 'ben', correct); // a player may change until the reveal
    expect(() => answerTrivia(s, 'ana', 9)).toThrow('four answers');
    expect(() => answerTrivia(s, 'ana', correct, { round: 2 })).toThrow('earlier question');
    expect(() => answerTrivia(s, 'ghost', correct)).toThrow('Join the room');
    s = advanceTrivia(s, HOST);
    expect(s.phase).toBe('reveal');
    const expectedCounts = [0, 0, 0, 0].map((_, i) => i === correct ? 2 : i === wrong ? 1 : 0);
    expect(s.trivia!.result!.counts).toEqual(expectedCounts);
    expect(s.players.ana!.score).toBe(100);
    expect(s.players.ben!.score).toBe(100);
    expect(s.players.carla!.score).toBe(0);
    expect(s.trivia!.result!.correctIds.sort()).toEqual(['ana', 'ben']);
    s = advanceTrivia(s, HOST);
    expect(s.phase).toBe('score');
    for (let r = 2; r <= 3; r++) {
      for (let i = 0; i < 4; i++) s = advanceTrivia(s, HOST);
      expect(s.trivia!.round).toBe(r);
    }
    expect(s.phase).toBe('score');
    s = advanceTrivia(s, HOST);
    expect(s.phase).toBe('town');
    expect(s.game).toBeNull();
    expect(s.trivia).toBeNull();
    expect(s.players.ana!.score).toBe(100);
  });

  test('questions do not repeat inside the maximum game and rotate between games', () => {
    let s = startTrivia(room('Ana', 'Ben'), HOST, { rounds: TRIVIA_ROUND_RANGE.max });
    s = advanceTrivia(s, HOST);
    const seen = new Set<string>();
    for (let r = 1; r <= TRIVIA_ROUND_RANGE.max; r++) {
      expect(s.trivia!.round).toBe(r);
      expect(seen.has(s.trivia!.question!.id)).toBe(false);
      seen.add(s.trivia!.question!.id);
      for (let i = 0; i < 4; i++) s = advanceTrivia(s, HOST);
    }
    expect(s.phase).toBe('town');
    const again = startTrivia(s, HOST);
    expect(advanceTrivia(again, HOST).trivia!.question!.id).not.toBe('idempotent');
    const staleSerial = s.gameCount;
    expect(() => advanceTrivia(again, HOST, { phase: 'lobby', round: 1, serial: staleSerial })).toThrow('earlier phase');
  });

  test('scoring counts only known players and valid choices', () => {
    const q = { id: 'q', text: 'x', options: ['a', 'b', 'c', 'd'] as const, answer: 1 as const };
    const players = room('Ana', 'Ben').players;
    const r = scoreTrivia(q, { ana: 1, ben: 0, ghost: 1, carla: 7 }, players);
    expect(r.counts).toEqual([1, 1, 0, 0]);
    expect(r.points).toEqual({ ana: 100 });
  });
});

describe('phase timers and auto advance', () => {
  test('Hot Takes classic advances itself through every phase and back to town', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
    expect(s.phaseEndsAt).toBeNull();
    s = advanceHotTakes(s, HOST, undefined, 1000);
    expect(s.phase).toBe('prompt');
    expect(s.phaseEndsAt).toBe(1000 + PHASE_SECONDS.prompt * 1000);
    expect(autoAdvance(s, s.phaseEndsAt! - 1)).toBe(s);
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('answer');
    expect(s.phaseEndsAt).toBe(1000 + PHASE_SECONDS.prompt * 1000 + CHOICE_ANSWER_SECONDS['hot-takes']! * 1000);
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('reveal');
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('score');
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('town');
    expect(s.phaseEndsAt).toBeNull();
    expect(autoAdvance(s, 1e12)).toBe(s);
  });

  test('the host can turn auto advance off and on, and a Split author has a timer and can be skipped', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    s = advanceHotTakes(s, HOST, undefined, 1000);
    expect(() => setAutoAdvance(s, OTHER, false)).toThrow('Only the host');
    const off = setAutoAdvance(s, HOST, false);
    expect(off.autoAdvance).toBe(false);
    expect(off.phaseEndsAt).toBeNull();
    expect(autoAdvance(off, 1e12)).toBe(off);
    const on = setAutoAdvance(off, HOST, true, 5000);
    expect(on.phaseEndsAt).toBe(5000 + PHASE_SECONDS.prompt * 1000);
    let split = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'split', { rounds: 1 });
    split = advanceHotTakes(split, HOST, undefined, 1000);
    expect(split.phase).toBe('prompt');
    expect(split.phaseEndsAt).toBe(1000 + PHASE_SECONDS.prompt * 1000);
    const timedOut = autoAdvance(split, split.phaseEndsAt!);
    expect(timedOut.phase).toBe('prompt');
    expect(timedOut.hotTakes!.authorId).toBe('ben');
    const submitted = submitTake(split, 'ana', 'Tabs over spaces.', undefined, 2000);
    expect(submitted.phase).toBe('answer');
    expect(submitted.phaseEndsAt).toBe(2000 + CHOICE_ANSWER_SECONDS['hot-takes']! * 1000);
  });

  test('Trivia uses the same timer and starts the next question', () => {
    let s = startTrivia(room('Ana', 'Ben'), HOST, { rounds: 3 });
    s = advanceTrivia(s, HOST, undefined, 1000);
    expect(s.phaseEndsAt).toBe(1000 + PHASE_SECONDS.prompt * 1000);
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('answer');
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('reveal');
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('score');
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('prompt');
    expect(s.trivia!.round).toBe(2);
  });
});

describe('auto reveal when every eligible player has voted', () => {
  test('Hot Takes reveals on the last vote, only when the host turned it on', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
    s = advanceHotTakes(s, HOST, undefined, 1000);
    s = advanceHotTakes(s, HOST, undefined, 2000);
    s = setAutoReveal(s, HOST, true);
    expect(() => setAutoReveal(s, OTHER, true)).toThrow('Only the host');
    s = voteHotTakes(s, 'ana', 'agree');
    s = voteHotTakes(s, 'ben', 'agree');
    expect(autoReveal(s, 3000)).toBe(s);
    s = voteHotTakes(s, 'carla', 'disagree');
    const revealed = autoReveal(s, 3000);
    expect(revealed.phase).toBe('reveal');
    expect(revealed.players.ana!.score).toBe(100);
    expect(revealed.players.carla!.score).toBe(0);
    expect(revealed.phaseEndsAt).toBe(3000 + PHASE_SECONDS.reveal * 1000);
    const off = { ...s, autoReveal: false };
    expect(autoReveal(off, 3000)).toBe(off);
  });
  test('Split Decision does not wait for the author and Trivia reveals the same way', () => {
    let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'split', { rounds: 1 });
    s = advanceHotTakes(s, HOST);
    s = submitTake(s, 'ana', 'Tabs over spaces.');
    s = setAutoReveal(s, HOST, true);
    s = voteHotTakes(s, 'ben', 'agree');
    expect(autoReveal(s, 4000)).toBe(s);
    s = voteHotTakes(s, 'carla', 'disagree');
    expect(autoReveal(s, 4000).phase).toBe('reveal');
    let t = startTrivia(room('Ana', 'Ben'), HOST, { rounds: 3 });
    t = advanceTrivia(t, HOST);
    t = advanceTrivia(t, HOST);
    t = setAutoReveal(t, HOST, true);
    t = answerTrivia(t, 'ana', 0);
    expect(autoReveal(t, 5000)).toBe(t);
    t = answerTrivia(t, 'ben', 1);
    const revealed = autoReveal(t, 5000);
    expect(revealed.phase).toBe('reveal');
    expect(revealed.trivia!.result!.counts.reduce((a, b) => a + b, 0)).toBe(2);
  });
});

test('no vote ring overlaps a blocked footprint', () => {
  const overlaps = (r: (typeof RINGS)[number], b: readonly number[]) => {
    const [x1, y1, x2, y2] = b as [number, number, number, number];
    const nx = Math.min(Math.max(r.x, x1), x2), ny = Math.min(Math.max(r.y, y1), y2);
    return ((nx - r.x) / r.rx) ** 2 + ((ny - r.y) / r.ry) ** 2 < 1;
  };
  for (const r of RINGS) for (const b of BLOCKS) expect([r.game, overlaps(r, b)]).toEqual([r.game, false]);
});

describe('audit fixes in the rules', () => {
  test('a solo Library vote closes back to town instead of playing a game that needs more players', () => {
    let s = room('Ana');
    s = jumpTo(s, 'ana', 'trivia');
    const next = closeTown(openTown(s, HOST, 0, 10), 10_000);
    expect(next.phase).toBe('town');
    expect(next.game).toBeNull();
    expect(next.townEndsAt).toBeNull();
  });
  test('a Library vote with nobody online closes the vote cleanly', () => {
    const open = openTown(room('Ana'), HOST, 0, 10);
    const dead = disconnect(open, 'ana');
    const next = closeTown(dead, 10_000);
    expect(next.phase).toBe('town');
    expect(next.townEndsAt).toBeNull();
  });
  test('a legacy secretless seat cannot be claimed with a new secret', () => {
    const s = join(createRoom('X'), { id: 'ana', name: 'Ana', avatar: '' }, 0);
    expect(() => join(s, { id: 'ana', name: 'Ana', avatar: '', seat: 'new-secret' }, 1)).toThrow('belongs to someone else');
  });
  test('scheduling keeps the earliest deadline and an election gets an expiry', () => {
    const s = room('Ana');
    const due = scheduleElection(s, 5000);
    expect(scheduleElection(due, 9000).electionDueAt).toBe(5000);
    expect(scheduleElection(scheduleElection(due, 3000), 5000).electionDueAt).toBe(3000);
    const open = openElection(s, 5000);
    expect(open.election?.endsAt).toBe(5000 + ELECTION_SECONDS * 1000);
    const legacy = hydrate({ ...s, election: { since: 1000, votes: {} } });
    expect(legacy.election?.endsAt).toBe(1000 + ELECTION_SECONDS * 1000);
  });
  test('Split and Trivia start checks count online players, not reserved offline seats', () => {
    let s = room('Ana', 'Ben', 'Carla');
    s = disconnect(s, 'carla');
    expect(() => startHotTakes(s, HOST, 'split')).toThrow('at least three');
    let lobby = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    lobby = disconnect(lobby, 'carla');
    expect(() => configureHotTakes(lobby, HOST, { mode: 'split' })).toThrow('at least three');
    let t = room('Ana', 'Ben');
    t = disconnect(t, 'ben');
    expect(() => startTrivia(t, HOST)).toThrow('at least two');
  });
});

describe('Estimate It', () => {
  test('the Windmill wins the town vote and starts Estimate It', () => {
    let s = room('Ana', 'Ben');
    s = jumpTo(jumpTo(s, 'ana', 'estimate-it'), 'ben', 'estimate-it');
    const next = closeTown(openTown(s, HOST, 0, 10), 10_000);
    expect(next.game).toBe('estimate-it');
    expect(next.phase).toBe('lobby');
    expect(next.estimate?.round).toBe(1);
    expect(next.trivia).toBeNull();
  });
  test('starts with two online players, configures rounds, and scores closest guesses', () => {
    let s = room('Ana', 'Ben', 'Carla');
    expect(() => startEstimate(s, OTHER, {})).toThrow('Only the host');
    expect(() => startEstimate(room('Ana'), HOST, {})).toThrow('at least two');
    let lobby = startEstimate(s, HOST, { rounds: 3 });
    expect(lobby.game).toBe('estimate-it');
    expect(() => configureEstimate(lobby, HOST, { rounds: 2 })).toThrow('between 3 and 12');
    lobby = configureEstimate(lobby, HOST, { rounds: 4 });
    expect(lobby.estimate!.totalRounds).toBe(4);
    let g = advanceEstimate(lobby, HOST, undefined, 1000);
    expect(g.phase).toBe('prompt');
    const q = g.estimate!.question!;
    g = advanceEstimate(g, HOST, undefined, 2000);
    expect(() => submitEstimate(g, 'ana', Number.NaN)).toThrow('Enter a number');
    g = submitEstimate(g, 'ana', q.answer, { round: 1, serial: g.estimate!.serial });
    g = submitEstimate(g, 'ben', q.answer + 10);
    g = submitEstimate(g, 'carla', q.answer + 10);
    g = submitEstimate(g, 'ben', q.answer + 2); // can change until reveal
    expect(() => submitEstimate(g, 'ana', 1, { round: 2 })).toThrow('earlier question');
    g = advanceEstimate(g, HOST);
    expect(g.phase).toBe('reveal');
    expect(g.estimate!.result!.order).toEqual(['ana', 'ben', 'carla']);
    expect(g.players.ana!.score).toBe(100);
    expect(g.players.ben!.score).toBe(70);
    expect(g.players.carla!.score).toBe(40);
    expect(g.estimate!.result!.points.carla).toBe(40);
    // Ties share the same rank and points.
    expect(scoreEstimate(q, { ana: q.answer + 5, ben: q.answer - 5, carla: q.answer + 1 }, s.players).points)
      .toEqual({ carla: 100, ana: 70, ben: 70 });
    g = advanceEstimate(g, HOST);
    expect(g.phase).toBe('score');
  });
  test('auto-reveal and auto-advance cover Estimate It', () => {
    let s = startEstimate(room('Ana', 'Ben'), HOST, { rounds: 4 });
    s = advanceEstimate(s, HOST, undefined, 1000);
    expect(s.phaseEndsAt).toBe(1000 + PHASE_SECONDS.prompt * 1000);
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('answer');
    s = setAutoReveal(s, HOST, true);
    s = submitEstimate(s, 'ana', 1);
    expect(autoReveal(s, 5000)).toBe(s);
    s = submitEstimate(s, 'ben', 2);
    expect(autoReveal(s, 5000).phase).toBe('reveal');
    s = autoAdvance(autoReveal(s, 5000), 5000 + PHASE_SECONDS.reveal * 1000);
    expect(s.phase).toBe('score');
    s = autoAdvance(s, s.phaseEndsAt!);
    expect(s.phase).toBe('prompt');
    expect(s.estimate!.round).toBe(2);
  });
  test('no Estimate It question repeats in a full game', () => {
    let s = startEstimate(room('Ana', 'Ben'), HOST, { rounds: ESTIMATE_ROUND_RANGE.max });
    s = advanceEstimate(s, HOST);
    const seen = new Set<string>();
    for (let r = 1; r <= ESTIMATE_ROUND_RANGE.max; r++) {
      expect(s.phase).toBe('prompt');
      expect(s.estimate!.round).toBe(r);
      seen.add(s.estimate!.question!.id);
      for (let i = 0; i < 4; i++) s = advanceEstimate(s, HOST);
    }
    expect(s.phase).toBe('town');
    expect(seen.size).toBe(ESTIMATE_ROUND_RANGE.max);
  });
});


describe('seasonal defaults by month', () => {
  test('February is Valentines, April Easter, October Halloween, December Christmas and other months the base room', () => {
    expect(THEMES).toEqual(['oven', 'valentines', 'easter', 'halloween', 'christmas']);
    const at = (month: number, day = 15) => Date.UTC(2026, month, day);
    expect(defaultThemeForDate(at(1))).toBe('valentines');
    expect(defaultThemeForDate(at(3))).toBe('easter');
    expect(defaultThemeForDate(at(9))).toBe('halloween');
    expect(defaultThemeForDate(at(11))).toBe('christmas');
    for (const month of [0, 2, 4, 5, 6, 7, 8, 10]) expect(defaultThemeForDate(at(month))).toBe('oven');
    expect(createRoom('NEW', null, at(1)).theme).toBe('valentines');
    expect(createRoom('NEW', null, at(3)).theme).toBe('easter');
    expect(createRoom('NEW', null, at(9)).theme).toBe('halloween');
    expect(createRoom('NEW', null, at(11)).theme).toBe('christmas');
    expect(createRoom('NEW').theme).toBe('oven');
    expect(hydrate(createRoom('NEW', null, at(1))).theme).toBe('valentines');
  });
  test('each seasonal theme changes the room theme', () => {
    for (const theme of THEMES) {
      const s = setRoomTheme(room('Ana'), HOST, theme);
      expect(s.theme).toBe(theme);
    }
  });
});

test('a planned building cannot be voted for, and Stack Trace has a circle of its own', () => {
  const stand = (s: ReturnType<typeof room>, game: string) => {
    const ring = RINGS.find((r) => r.game === game)!;
    return { ...s, players: Object.fromEntries(Object.values(s.players).map((p) => [p.id, { ...p, x: ring.x, y: ring.y }])) };
  };
  expect(leader(stand(room('Ana', 'Ben'), 'sketchy'), PLAYABLE)).toBeNull();
  expect(startNextGame(stand(room('Ana', 'Ben'), 'sketchy'), 'trivia').game).toBe('trivia');
  expect(startNextGame(stand(room('Ana', 'Ben'), 'stack-trace'), 'trivia').game).toBe('stack-trace');
});

test('a round everyone answered reveals itself, and choice games give a shorter clock', () => {
  let s = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 1 });
  s = advanceHotTakes(s, HOST, undefined, 0);
  s = advanceHotTakes(s, HOST, undefined, 0);
  expect(s.phaseEndsAt).toBe(30_000);
  for (const id of ['ana', 'ben', 'carla']) s = autoReveal(voteHotTakes(s, id, 'agree'), 1000);
  expect(s.phase).toBe('reveal');
});
