import { describe, expect, test } from 'bun:test';
import { triviaPackById } from './trivia.ts';
import { CHRISTMAS_TAKES, hotTakesPackById } from './hot-takes.ts';
import { readFileSync } from 'node:fs';
import { CATALOG, specOf } from './games.ts';
import { PLAYABLE, RINGS, autoReveal, configureGame, createRoom, join, startGame, advanceGame, actGame, setWatching, openPodium, resetSession, closePodium, setRoomTheme } from './room-state.ts';
import { configureHotTakes } from './test-games.ts';
import { hostStage, playerStage, arenaState, townState } from './fragments.ts';
import { VIEWS } from './views/index.ts';
import { MODULES, moduleFor } from './modules/index.ts';
import { ROOM_FOR_GAME, ROOM_INFO, ROOMS, roomIdForGame, sceneForState } from './rooms.ts';
import { HOT_TAKES_PACK_LIST } from './hot-takes.ts';
import { TRIVIA_PACK_LIST } from './trivia.ts';
import { ESTIMATE_PACK_LIST } from './estimate.ts';
import { CATEGORY_CLASH_PACK_LIST, clashClueOrder } from './category-clash.ts';
import { STACK_TRACE_PACK_LIST } from './stack-trace.ts';
import { packChoices } from './packs.ts';
import { advanceHotTakes, advanceTrivia, answerTrivia, startTrivia, startEstimate, startHotTakes, configureTrivia, configureEstimate, submitEstimate, advanceEstimate, startCategoryClash, advanceCategoryClash, answerCategoryClash, startStackTrace, advanceStackTrace, answerStackTrace } from './test-games.ts';

const HOST_KEY = 'host-key-0123456789';
const HOST = { hostKey: HOST_KEY };

function room(...names: string[]) {
  let s = createRoom('TEST', HOST_KEY);
  names.forEach((n, i) => { s = join(s, { id: n.toLowerCase(), name: n, avatar: 'toast-jam', seat: n.toLowerCase() }, i); });
  return s;
}

describe('module architecture', () => {
  test('every playable game has a module, a view, a room and a matching catalog entry', () => {
    for (const id of PLAYABLE) {
      const spec = specOf(id);
      expect(spec.status).toBe('playable');
      const mod = moduleFor(id);
      expect(mod).not.toBeNull();
      expect(mod!.minPlayers).toBe(spec.players.min);
      expect(VIEWS[id]).toBeDefined();
      expect(ROOM_FOR_GAME[id]).toBeDefined();
      const roomId = roomIdForGame(id);
      expect(ROOMS[roomId]).toBeDefined();
      expect(ROOMS[roomId]!.games).toContain(id);
      expect(ROOM_INFO[roomId]).toBeDefined();
    }
    expect(Object.keys(MODULES).sort()).toEqual([...PLAYABLE].sort());
    expect(CATALOG.filter((g) => g.status === 'playable').map((g) => g.id)).toEqual([...PLAYABLE]);
  });

  test('a module exposes its pack choices and they match the generated Markdown packs', () => {
    expect(packChoices('hot-takes').map((p) => p.id)).toEqual(HOT_TAKES_PACK_LIST.map((p) => p.id));
    expect(packChoices('trivia').map((p) => p.id)).toEqual(TRIVIA_PACK_LIST.map((p) => p.id));
    expect(packChoices('estimate-it').map((p) => p.id)).toEqual(ESTIMATE_PACK_LIST.map((p) => p.id));
    expect(packChoices('category-clash').map((p) => p.id)).toEqual(CATEGORY_CLASH_PACK_LIST.map((p) => p.id));
    expect(packChoices('stack-trace').map((p) => p.id)).toEqual(STACK_TRACE_PACK_LIST.map((p) => p.id));
    for (const list of [HOT_TAKES_PACK_LIST, TRIVIA_PACK_LIST, ESTIMATE_PACK_LIST, STACK_TRACE_PACK_LIST]) {
      expect(list.length).toBeGreaterThanOrEqual(2);
      for (const pack of list) {
        expect(pack.items.length).toBeGreaterThanOrEqual(12);
        expect(new Set(pack.items.map((i) => i.id)).size).toBe(pack.items.length);
      }
    }
    for (const pack of CATEGORY_CLASH_PACK_LIST) {
      expect(pack.categories.length).toBeGreaterThanOrEqual(3);
      expect(clashClueOrder(pack).length).toBeGreaterThanOrEqual(12);
      expect(new Set(clashClueOrder(pack).map((c) => c.id)).size).toBe(clashClueOrder(pack).length);
    }
    for (const q of TRIVIA_PACK_LIST.flatMap((p) => p.items)) {
      expect(q.options).toHaveLength(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThanOrEqual(3);
    }
    for (const q of STACK_TRACE_PACK_LIST.flatMap((p) => p.items)) {
      expect(q.options).toHaveLength(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThanOrEqual(3);
      expect(q.prompt.length).toBeGreaterThan(5);
      expect(q.code.length).toBeGreaterThan(5);
    }
  });

  test('the generic engine dispatch starts, configures, advances and acts for any game', () => {
    let s = startGame(room('Ana', 'Ben', 'Carla'), HOST, 'trivia', { rounds: 3, gameCount: 0 });
    expect(s.game).toBe('trivia');
    expect(s.roomId).toBe('library');
    s = configureGame(s, HOST, 'trivia', { rounds: 4, pack: 'spicy' });
    expect(s.trivia!.totalRounds).toBe(4);
    expect(s.trivia!.pack).toBe('spicy');
    s = advanceGame(s, HOST, { phase: 'lobby', round: 1, serial: s.trivia!.serial }, 1000);
    expect(s.phase).toBe('prompt');
    expect(TRIVIA_PACK_LIST.find((p) => p.id === 'spicy')!.items.map((q) => q.id)).toContain(s.trivia!.question!.id);
    s = advanceGame(s, HOST, { phase: 'prompt', round: 1, serial: s.trivia!.serial }, 2000);
    s = actGame(s, 'ana', { action: 'answer', choice: s.trivia!.question!.answer, round: 1, serial: s.trivia!.serial }, 3000);
    expect(s.trivia!.answers.ana).toBe(s.trivia!.question!.answer);
  });

  test('packs can be chosen in every game lobby', () => {
    let hot = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    hot = configureHotTakesPack(hot);
    expect(hot.hotTakes!.pack).toBe('spicy');
    let triv = configureTrivia(startTrivia(room('Ana', 'Ben'), HOST, { rounds: 3 }), HOST, { pack: 'spicy' });
    expect(triv.trivia!.pack).toBe('spicy');
    let est = configureEstimate(startEstimate(room('Ana', 'Ben'), HOST, { rounds: 3 }), HOST, { pack: 'spicy' });
    expect(est.estimate!.pack).toBe('spicy');
    let clash = configureGame(startCategoryClash(room('Ana', 'Ben', 'Cy', 'Dee'), HOST, { rounds: 3 }), HOST, 'category-clash', { pack: 'spicy', wagers: false });
    expect((clash.gameStates!['category-clash'] as { pack?: string; wagers: boolean }).pack).toBe('spicy');
    expect((clash.gameStates!['category-clash'] as { pack?: string; wagers: boolean }).wagers).toBe(false);
    let trace = configureGame(startStackTrace(room('Ana', 'Ben'), HOST, { rounds: 3 }), HOST, 'stack-trace', { pack: 'spicy' });
    expect((trace.gameStates!['stack-trace'] as { pack?: string }).pack).toBe('spicy');
  });
});

function configureHotTakesPack(state: ReturnType<typeof startHotTakes>) {
  // Use the generic entry point that the lobby form posts.
  return configureGame(state, HOST, 'hot-takes', { pack: 'spicy' });
}

describe('audience and late joins', () => {
  test('a late joiner lands as an audience member and can join in', () => {
    let s = startTrivia(room('Ana', 'Ben'), HOST, { rounds: 3 });
    s = advanceTrivia(s, HOST);
    s = advanceTrivia(s, HOST);
    s = join(s, { id: 'carla', name: 'Carla', avatar: '', seat: 'carla' }, 10);
    expect(s.players.carla!.watching).toBe(true);
    expect(answerTrivia).toBeDefined();
    // While Carla watches, only Ana and Ben are needed for auto-reveal.
    s = answerTrivia(s, 'ana', 0);
    s = answerTrivia(s, 'ben', 1);
    const revealed = advanceTrivia(s, HOST);
    expect(revealed.phase).toBe('reveal');
    expect(playerStage(revealed, 'carla')).toContain('You are watching');
    expect(hostStage(revealed)).toContain('1 watching');
    let back = setWatching(revealed, 'carla', false);
    expect(back.players.carla!.watching).toBe(false);
    expect(playerStage(back, 'carla')).not.toContain('You are watching');
    expect(() => setWatching(back, 'ghost', true)).toThrow('Join the room');
    expect(() => setWatching(room('Ana'), 'ana', true)).toThrow('no game to watch');
  });

  test('Estimate It rejects numbers outside the allowed range', () => {
    let s = startEstimate(room('Ana', 'Ben'), HOST, { rounds: 3 });
    s = advanceEstimateForTest(s);
    s = advanceEstimateForTest(s);
    expect(() => submitEstimate(s, 'ana', 2_000_000_000)).toThrow('between');
    const ok = submitEstimate(s, 'ana', -250);
    expect(ok.estimate!.guesses.ana).toBe(-250);
  });
});

function advanceEstimateForTest(s: ReturnType<typeof startEstimate>) {
  return advanceEstimate(s, HOST);
}

describe('session podium and reset', () => {
  test('a finished game is logged, the podium opens for the host, and a new session clears scores', () => {
    let s = startTrivia(room('Ana', 'Ben'), HOST, { rounds: 3 });
    for (let r = 1; r <= 3; r++) {
      s = advanceTrivia(s, HOST);
      const q = s.trivia!.question!;
      s = advanceTrivia(s, HOST);
      s = answerTrivia(s, 'ana', q.answer);
      s = advanceTrivia(s, HOST);
      s = advanceTrivia(s, HOST);
    }
    expect(s.phase).toBe('score');
    s = advanceTrivia(s, HOST);
    expect(s.phase).toBe('town');
    expect(s.sessionGames).toHaveLength(1);
    expect(s.sessionGames![0]!.winners).toEqual(['ana']);
    expect(() => openPodium(s, { hostKey: 'wrong-key-0123456789' })).toThrow('Only the host');
    const open = openPodium(s, HOST);
    expect(open.podiumOpen).toBe(true);
    expect(hostStage(open)).toContain('Tonight\'s podium');
    expect(hostStage(open)).toContain('Ana takes tonight with 300!');
    expect(playerStage(open, 'ben')).toContain('Ana takes tonight with 300!');
    expect(playerStage(open, 'ana')).toContain('you</span>');
    expect(hostStage(open)).toContain('Start a new session');
    const closed = closePodium(open, HOST);
    expect(closed.podiumOpen).toBe(false);
    const fresh = resetSession(closed, HOST);
    expect(fresh.players.ana!.score).toBe(0);
    expect(fresh.players.ben!.score).toBe(0);
    expect(fresh.sessionGames).toEqual([]);
    expect(() => openPodium(fresh, HOST)).toThrow('No games have finished');
  });
});

describe('rooms are active on the server and client', () => {
  test('each game starts in its own room and the arena fragment names it', () => {
    const triv = startTrivia(room('Ana', 'Ben'), HOST, { rounds: 3 });
    expect(triv.roomId).toBe('library');
    const html = arenaState(triv, 'ana', 5);
    expect(html).toContain('data-room="library"');
    expect(html).toContain('data-t="bell" data-x="855"');
    const est = startEstimate(room('Ana', 'Ben'), HOST, { rounds: 3 });
    expect(est.roomId).toBe('windmill');
    expect(arenaState(est, null, 5)).toContain('data-room="windmill"');
    const hot = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic');
    expect(hot.roomId).toBe('bakery');
    expect(sceneForState(triv).id).toBe('library');
    expect(sceneForState(est).id).toBe('windmill');
    expect(townState(triv, null, 1)).toContain('data-room-title="The Library"');
    expect(townState(est, null, 1)).toContain('data-room-title="The Windmill"');
  });

  test('the banner is no longer hardcoded to The Oven and reads the active room', () => {
    for (const page of ['host.html', 'play.html']) {
      const html = readFileSync(new URL(`../public/${page}`, import.meta.url), 'utf8');
      expect(html).toContain('id="room-banner-title"');
      expect(html).toContain('id="room-banner-icon"');
    }
    const triv = startTrivia(room('Ana', 'Ben'), HOST, { rounds: 3 });
    expect(townState(triv, null, 1)).toContain('The Library');
    expect(townState(join(createRoom('T', HOST_KEY), { id: 'a', name: 'Ana', avatar: '' }, 0), null, 1)).toContain('Toast Town');
  });

  test('every ring carries a label offset and the scene uses it', () => {
    for (const r of RINGS) {
      expect(Number.isFinite(r.labelDx)).toBe(true);
      expect(Number.isFinite(r.labelDy)).toBe(true);
    }
    const scene = readFileSync(new URL('../public/town/town-scene.html', import.meta.url), 'utf8');
    const first = RINGS.find((r) => r.game === 'hot-takes')!;
    expect(scene).toContain(`left:${first.x + first.labelDx}px;top:${Math.round(first.y + first.ry * 0.62 + first.labelDy)}px`);
  });
});

describe('gameplay engine polish', () => {
  test('a seasonal room dresses the default Hot Takes deck but honours an explicit Spicy pack', () => {
    let s = setRoomTheme(room('Ana', 'Ben', 'Carla'), HOST, 'christmas');
    s = startHotTakes(s, HOST, 'classic');
    s = advanceHotTakes(s, HOST);
    expect(CHRISTMAS_TAKES).toContain(s.hotTakes!.take!.text);
    let spicyState = setRoomTheme(room('Ana', 'Ben', 'Carla'), HOST, 'christmas');
    spicyState = configureGame(startHotTakes(spicyState, HOST, 'classic'), HOST, 'hot-takes', { pack: 'spicy' });
    spicyState = advanceHotTakes(spicyState, HOST);
    expect(hotTakesPackById('spicy')!.items.map((i) => i.text)).toContain(spicyState.hotTakes!.take!.text);
    expect(CHRISTMAS_TAKES).not.toContain(spicyState.hotTakes!.take!.text);
  });
  test('every playable game has a clean autoplay through its rounds and back to town', () => {
    // Hot Takes classic
    let hot = startHotTakes(room('Ana', 'Ben', 'Carla'), HOST, 'classic', { rounds: 3 });
    hot = advanceHotTakes(hot, HOST);
    for (let r = 1; r <= 3; r++) {
      hot = advanceHotTakes(hot, HOST);
      for (const id of ['ana', 'ben', 'carla']) for (const action of ['vote', 'guess']) hot = actGame(hot, id, { action, choice: 'agree', round: r, serial: hot.hotTakes!.serial }, 1000)!;
      hot = advanceHotTakes(hot, HOST);
      hot = advanceHotTakes(hot, HOST);
      hot = advanceHotTakes(hot, HOST);
    }
    expect(hot.phase).toBe('town');
    expect(hot.sessionGames).toHaveLength(1);
    // Trivia
    let triv = startTrivia(room('Ana', 'Ben'), HOST, { rounds: 3 });
    triv = advanceTrivia(triv, HOST);
    for (let r = 1; r <= 3; r++) {
      const q = triv.trivia!.question!;
      triv = advanceTrivia(triv, HOST);
      triv = actGame(triv, 'ana', { action: 'answer', choice: q.answer, round: r, serial: triv.trivia!.serial }, 1000)!;
      triv = actGame(triv, 'ben', { action: 'answer', choice: (q.answer + 1) % 4, round: r, serial: triv.trivia!.serial }, 1000)!;
      triv = advanceTrivia(triv, HOST);
      triv = advanceTrivia(triv, HOST);
      triv = advanceTrivia(triv, HOST);
    }
    expect(triv.phase).toBe('town');
    expect(triv.sessionGames).toHaveLength(1);
    // Estimate It
    let est = startEstimate(room('Ana', 'Ben'), HOST, { rounds: 3 });
    est = advanceEstimate(est, HOST);
    for (let r = 1; r <= 3; r++) {
      const q = est.estimate!.question!;
      est = advanceEstimate(est, HOST);
      est = actGame(est, 'ana', { action: 'estimate', value: q.answer, round: r, serial: est.estimate!.serial }, 1000)!;
      est = actGame(est, 'ben', { action: 'estimate', value: q.answer + 5, round: r, serial: est.estimate!.serial }, 1000)!;
      est = advanceEstimate(est, HOST);
      est = advanceEstimate(est, HOST);
      est = advanceEstimate(est, HOST);
    }
    expect(est.phase).toBe('town');
    expect(est.sessionGames).toHaveLength(1);
    // Category Clash
    let clash = startCategoryClash(room('Ana', 'Ben', 'Cy', 'Dee'), HOST, { rounds: 3, wagers: false });
    clash = advanceCategoryClash(clash, HOST);
    for (let r = 1; r <= 3; r++) {
      const clue = (clash.gameStates!['category-clash'] as { clue: { answer: string }; serial: number }).clue;
      const serial = (clash.gameStates!['category-clash'] as { serial: number }).serial;
      clash = advanceCategoryClash(clash, HOST);
      clash = actGame(clash, 'ana', { action: 'answer', text: clue.answer, round: r, serial }, 1000)!;
      clash = actGame(clash, 'ben', { action: 'answer', text: clue.answer, round: r, serial }, 1100)!;
      clash = actGame(clash, 'cy', { action: 'answer', text: 'nope', round: r, serial }, 1200)!;
      clash = actGame(clash, 'dee', { action: 'answer', text: 'nope', round: r, serial }, 1300)!;
      clash = advanceCategoryClash(clash, HOST);
      clash = advanceCategoryClash(clash, HOST);
      clash = advanceCategoryClash(clash, HOST);
    }
    expect(clash.phase).toBe('town');
    expect(clash.sessionGames).toHaveLength(1);
    // Name That Stack Trace
    let trace = startStackTrace(room('Ana', 'Ben'), HOST, { rounds: 3 });
    trace = advanceStackTrace(trace, HOST);
    for (let r = 1; r <= 3; r++) {
      const q = (trace.gameStates!['stack-trace'] as { question: { answer: number }; serial: number }).question;
      const serial = (trace.gameStates!['stack-trace'] as { serial: number }).serial;
      trace = advanceStackTrace(trace, HOST);
      trace = actGame(trace, 'ana', { action: 'answer', choice: q.answer, round: r, serial }, 1000)!;
      trace = actGame(trace, 'ben', { action: 'answer', choice: (q.answer + 1) % 4, round: r, serial }, 1000)!;
      trace = advanceStackTrace(trace, HOST);
      trace = advanceStackTrace(trace, HOST);
      trace = advanceStackTrace(trace, HOST);
    }
    expect(trace.phase).toBe('town');
    expect(trace.sessionGames).toHaveLength(1);
  });
  test('late audience members never count as missing answers in any answer game', () => {
    for (const id of ['hot-takes', 'trivia', 'estimate-it', 'category-clash', 'stack-trace'] as const) {
      const names = ['Ana', 'Ben', ...(id === 'hot-takes' ? ['Carla'] : id === 'category-clash' ? ['Carla', 'Dee'] : [])];
      let s = startGame(room(...names), HOST, id, { rounds: 3, gameCount: 0, ...(id === 'category-clash' ? { wagers: false } : {}) });
      s = advanceGame(s, HOST, { phase: 'lobby', round: 1, serial: activeSerial(s) }, 1000);
      s = advanceGame(s, HOST, { phase: 'prompt', round: 1, serial: activeSerial(s) }, 2000);
      s = join(s, { id: 'late', name: 'Late', avatar: '', seat: 'late-seat' }, 3000);
      expect(s.players.late!.watching).toBe(true);
      const action = id === 'trivia' || id === 'stack-trace' ? { action: 'answer', choice: 0 }
        : id === 'estimate-it' ? { action: 'estimate', value: 10 }
        : id === 'category-clash' ? { action: 'answer', text: 'answer' }
        : { action: 'vote', choice: 'agree' };
      const players = id === 'hot-takes' ? ['ana', 'ben', 'carla']
        : id === 'category-clash' ? ['ana', 'ben', 'carla', 'dee'] : ['ana', 'ben'];
      for (const p of players) s = actGame(s, p, { ...action, round: 1, serial: activeSerial(s) }, 4000)!;
      if (id === 'hot-takes') for (const p of players) s = actGame(s, p, { action: 'guess', choice: 'agree', round: 1, serial: activeSerial(s) }, 4000)!;
      const revealed = autoRevealForTest(s);
      expect(revealed.phase).toBe('reveal');
    }
  });
});

function activeSerial(s: ReturnType<typeof createRoom>): number {
  return (s.gameStates?.[s.game!] as { serial: number }).serial;
}
function autoRevealForTest(s: ReturnType<typeof createRoom>) {
  return autoReveal({ ...s, autoReveal: true }, 5000);
}
