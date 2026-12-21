// HTML fragments the room pushes over the socket. htmx swaps each one by id (hx-swap-oob), so
// the browser never holds game state: it shows whatever the server sent last.

import { ITEM_SPOTS, STATIONS, arenaOpen, bodyOf, stunned } from './arena.ts';
import { lineup, specOf } from './games.ts';
import { createRenderer } from './render.ts';
import { ESTIMATE_ROUND_RANGE, PLAYABLE, RINGS, TRIVIA_ROUND_RANGE, electionTally, leader, ownValue, playerOf, tally, type Player, type RoomState, type TriviaGame, type EstimateGame } from './room-state.ts';
import type { TriviaQuestion } from './trivia.ts';
import type { EstimateQuestion } from './estimate.ts';

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Scores are exact; the screen shows at most one decimal place. */
export function fmtPoints(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function playerList(state: RoomState): string {
  const items = Object.values(state.players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => `<li class="player" data-avatar="${esc(p.avatar)}">${esc(p.name)}${p.id === state.hostId ? ' <span class="host">host</span>' : ''}</li>`)
    .join('');
  return `<ul id="players" hx-swap-oob="true" aria-label="Players in the room">${items}</ul>`;
}

export function leaderBanner(state: RoomState): string {
  const lead = leader(state);
  if (!lead) return '<div id="leader" hx-swap-oob="true" class="ribbon" hidden></div>';
  const building = RINGS.find((r) => r.game === lead.game)!.building;
  return `<div id="leader" hx-swap-oob="true" class="ribbon" role="status">${esc(building)} is leading, ${lead.count} of ${lead.total}</div>`;
}

export function townUpdate(state: RoomState): string {
  return playerList(state) + leaderBanner(state);
}

// The counter fragment goes through the ported BATCH composition engine (src/render.ts): the
// template is a bundled string and player text arrives as a binding, so HTMLRewriter escapes it
// the same way the town fragments do. Nothing here builds markup by hand.
const COUNTER_TEMPLATE = `<div id="counter" hx-swap-oob="true" class="counter">
  <p class="counter-label">Toasts raised</p>
  <output class="counter-value" data-field="count">0</output>
  <p class="counter-by" data-field="by">Nobody has bumped it yet</p>
</div>`;

const renderer = createRenderer({ templates: { 't-counter': COUNTER_TEMPLATE }, missing: 'throw' });

export async function counterUpdate(state: RoomState): Promise<string> {
  const last = state.lastBump;
  const name = last ? (playerOf(state, last.playerId)?.name ?? 'someone who left') : null;
  return renderer.render('t-counter', {
    count: state.counter,
    by: name === null ? 'Nobody has bumped it yet' : `Last bumped by ${name}`,
  });
}

const CLEAR_ERROR = '<div id="toast-error" hx-swap-oob="innerHTML" role="alert"></div>';

/** Everything a phone shows: the town fragments, a cleared error line and the counter, all out of band. */
export async function roomUpdate(state: RoomState): Promise<string> {
  return townUpdate(state) + CLEAR_ERROR + (await counterUpdate(state));
}

/**
 * The town's live data, pushed to every screen as one hidden fragment. The page script reads it and
 * moves the toasts; it holds no game rules and keeps nothing the next push does not replace. Outside
 * the town phase it carries only the phase, so a game screen costs nothing extra.
 */
/**
 * What one phone needs to see. The host screen shows the whole room, but a phone only draws its own
 * toast and the ones around it, so it is sent those and nothing else. Without this every update goes
 * to every phone with every toast in it, and the traffic grows with the square of the crowd.
 */
export const INTEREST = { townRadius: 720, townMax: 30, arenaReach: 520, arenaMax: 24 } as const;

function chosen(people: Player[], me: Player | undefined, near: (p: Player) => number, within: number, max: number): Player[] {
  if (!me) return people.slice(0, max);
  const close = people.filter((p) => p.id !== me.id && near(p) <= within).sort((a, b) => near(a) - near(b)).slice(0, max - 1);
  // A stable order, so a frame that did not change is byte for byte the same as the last one.
  return [me, ...close].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
}

/** The side-view arena under a game: every toast's place, face and dazed state, and the item spots. */
export function arenaState(state: RoomState, pid: string | null, now: number): string {
  if (!arenaOpen(state)) return '<div id="arena-state" hx-swap-oob="true" hidden data-on="0"></div>';
  const online = Object.values(state.players).filter((p) => p.online);
  const me = pid ? state.players[pid] : undefined;
  const seen = pid ? chosen(online, me, (p) => Math.abs(bodyOf(p).x - bodyOf(me!).x), INTEREST.arenaReach, INTEREST.arenaMax) : online;
  const people = seen.map((p) => {
    const b = bodyOf(p);
    return `<i data-id="${esc(p.id)}" data-n="${esc(p.name)}" data-a="${esc(p.avatar)}" data-x="${Math.round(b.x)}" data-y="${Math.round(b.y)}" data-f="${b.f}"`
      + ` data-st="${stunned(b, now) ? 1 : 0}" data-pt="${b.punchAt}" data-it="${b.item ?? ''}" data-h="${b.hits}"${p.emote ? ` data-e="${p.emote.kind}" data-et="${p.emote.at}"` : ''}></i>`;
  }).join('');
  const spots = ITEM_SPOTS.map((s) => `<b data-s="${s.id}" data-x="${s.x}" data-y="${s.y}" data-on="${(state.arenaSpots?.[s.id] ?? 0) <= now ? 1 : 0}"></b>`).join('');
  const stations = STATIONS.map((t) => `<u data-t="${t.id}" data-x="${t.x}" data-at="${state.stations?.[t.id] ?? 0}"></u>`).join('');
  return `<div id="arena-state" hx-swap-oob="true" hidden data-on="1" data-you="${esc(pid ?? '')}" data-now="${now}" data-total="${online.length}">${people}${spots}${stations}</div>`;
}

export function townState(state: RoomState, pid: string | null, now: number): string {
  const town = state.phase === 'town';
  const lead = town ? leader(state, PLAYABLE) : null;
  const head = `id="town-state" hx-swap-oob="true" hidden data-phase="${state.phase}" data-theme="${state.theme}" data-room="${esc(state.code)}" data-you="${esc(pid ?? '')}" data-now="${now}" data-ends="${state.townEndsAt ?? ''}" data-game="${state.game ?? ''}" data-lead="${lead?.game ?? ''}" data-lead-count="${lead?.count ?? 0}" data-total="${lead?.total ?? Object.values(state.players).filter((p) => p.online).length}"`;
  if (!town) return `<div ${head}></div>`;
  const everyone = Object.values(state.players);
  const me = pid ? state.players[pid] : undefined;
  const seen = pid
    ? chosen(everyone.filter((p) => p.online), me, (p) => Math.hypot(p.x - me!.x, p.y - me!.y), INTEREST.townRadius, INTEREST.townMax)
    : [...everyone].sort((a, b) => a.joinedAt - b.joinedAt);
  const people = seen
    .map((p) => `<i data-id="${esc(p.id)}" data-n="${esc(p.name)}" data-a="${esc(p.avatar)}" data-x="${Math.round(p.x)}" data-y="${Math.round(p.y)}" data-on="${p.online ? 1 : 0}"${p.emote ? ` data-e="${p.emote.kind}" data-et="${p.emote.at}"` : ''}></i>`)
    .join('');
  const circles = [...tally(state)].map(([game, ids]) => `<b data-g="${game}" data-c="${ids.length}"></b>`).join('');
  return `<div ${head}>${people}${circles}</div>`;
}

// Hot Takes host and phone views. Every fragment carries id="stage" with hx-swap-oob so htmx
// swaps the panel in place; player text is always escaped, and phone views never carry the
// tally or other players' votes before reveal.

function modeLabel(mode: 'classic' | 'split'): string {
  return mode === 'split' ? 'Split Decision' : 'Hot Takes';
}

function scoreboard(state: RoomState, highlightId: string | null = null): string {
  const rows = Object.values(state.players)
    .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt || a.name.localeCompare(b.name))
    .map((p, i) => {
      const you = p.id === highlightId ? ' <span class="you">you</span>' : '';
      const offline = p.online ? '' : ' <span class="muted">offline</span>';
      return `<li class="${p.id === highlightId ? 'you' : ''}"><span class="rank">${i + 1}.</span> ${esc(p.name)}${you}${offline} <strong>${fmtPoints(p.score)}</strong></li>`;
    })
    .join('');
  return `<ol class="leaderboard">${rows}</ol>`;
}

function progress(game: { round: number; totalRounds: number }): string {
  return `Round ${game.round} of ${game.totalRounds}`;
}

function takeBlock(take: { text: string; authorId: string | null } | null, state: RoomState): string {
  if (!take) return '';
  const by = take.authorId == null
    ? ''
    : `<p class="byline">Written by ${esc(playerOf(state, take.authorId)?.name ?? 'a former player')}</p>`;
  return `<blockquote class="take">${esc(take.text)}</blockquote>${by}`;
}

function advanceForm(state: RoomState, label: string): string {
  const current = state.hotTakes ?? state.trivia ?? state.estimate ?? null;
  const round = current?.round ?? 0;
  const game = current?.serial ?? 0;
  return `<form ws-send><input type="hidden" name="t" value="advance"><input type="hidden" name="phase" value="${state.phase}"><input type="hidden" name="round" value="${round}"><input type="hidden" name="game" value="${game}"><button type="submit">${label}</button></form>`;
}

/** Host switch for the phase timer. On by default; off means only the host button moves the game. */
function autoForm(state: RoomState): string {
  const on = state.autoAdvance !== false;
  const reveal = state.autoReveal === true;
  return `<form ws-send class="chalk-form auto-form" aria-label="Auto advance"><input type="hidden" name="t" value="set_auto"><label>Auto-advance <select name="on" onchange="this.form.requestSubmit()"><option value="1"${on ? ' selected' : ''}>On</option><option value="0"${on ? '' : ' selected'}>Off</option></select></label></form>
    <form ws-send class="chalk-form auto-form" aria-label="Auto reveal"><input type="hidden" name="t" value="set_auto_reveal"><label>Reveal when all voted <select name="on" onchange="this.form.requestSubmit()"><option value="1"${reveal ? ' selected' : ''}>On</option><option value="0"${reveal ? '' : ' selected'}>Off</option></select></label></form>`;
}

const ANSWER_LETTERS = ['A', 'B', 'C', 'D'] as const;

/** The four options on the host board. Counts and the correct mark appear only on the reveal. */
function triviaOptions(question: TriviaQuestion, counts?: number[], correct?: number): string {
  return `<ol class="trivia-answers${counts ? ' reveal' : ''}">${question.options.map((option, i) =>
    `<li${correct === i ? ' class="correct"' : ''}><span class="letter">${ANSWER_LETTERS[i]}</span><span class="opt">${esc(option)}</span>${counts ? `<strong class="count">${counts[i] ?? 0}</strong>` : ''}</li>`,
  ).join('')}</ol>`;
}

/** Host stage for Trivia: lobby setup, question, answer count, reveal with counts, scores. */
function hostTriviaStage(state: RoomState, game: TriviaGame, open: string): string {
  const head = `<p class="eyebrow">Trivia · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    const spec = specOf('trivia');
    const n = Object.values(state.players).filter((p) => p.online).length;
    const l = lineup('trivia', n);
    const picks = Array.from({ length: TRIVIA_ROUND_RANGE.max - TRIVIA_ROUND_RANGE.min + 1 }, (_, i) => TRIVIA_ROUND_RANGE.min + i);
    return `${open}
      ${head}
      <h2>Lobby</h2>
      <p>${Object.keys(state.players).length} players ready · room ${esc(state.code)}</p>
      <div class="chalk-setup" aria-label="Setup for Trivia">
        <h3>${esc(spec.title)} · ${spec.players.min} to ${spec.players.soft} players, best ${spec.players.ideal[0]} to ${spec.players.ideal[1]}</h3>
        <p class="chalk-lineup${l.mode === 'too-few' || l.mode === 'too-many' ? ' warn' : ''}">${n} here: ${esc(l.note)}</p>
        <div class="chalk-controls">
          <form ws-send class="chalk-form" aria-label="Set up the game">
            <input type="hidden" name="t" value="set_trivia">
            <label>Questions <select name="rounds" onchange="this.form.requestSubmit()">
              ${picks.map((r) => `<option value="${r}"${game.totalRounds === r ? ' selected' : ''}>${r}</option>`).join('')}
            </select></label>
          </form>
          ${autoForm(state)}
        </div>
        <dl class="chalk-pack"><dt>Content pack</dt><dd>Team classics, more packs on the way</dd></dl>
      </div>
      ${seatList(state)}
      ${advanceForm(state, 'Start round 1')}
    </div>`;
  }
  const question = game.question;
  if (state.phase === 'prompt' && question) {
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      ${triviaOptions(question)}
      <p class="muted">Read it out on the call, then open answers.</p>
      ${advanceForm(state, 'Open answers')}
    </div>`;
  }
  if (state.phase === 'answer' && question) {
    const online = Object.values(state.players).filter((p) => p.online);
    const ids = new Set(online.map((p) => p.id));
    const answered = Object.keys(game.answers).filter((id) => ids.has(id)).length;
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      ${triviaOptions(question)}
      <p class="status">${answered} of ${online.length} answered</p>
      <p class="muted">Pick an answer on your phone. They can change it until you reveal.</p>
      ${advanceForm(state, 'Reveal answer')}
    </div>`;
  }
  if (state.phase === 'reveal' && question && game.result) {
    const r = game.result;
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      ${triviaOptions(question, r.counts, question.answer)}
      <p class="points">Correct answer: <strong>${ANSWER_LETTERS[question.answer]}. ${esc(question.options[question.answer])}</strong></p>
      <p class="points">${r.correctIds.length} got it right, +100 each.</p>
      ${advanceForm(state, 'Show scores')}
    </div>`;
  }
  const last = game.round >= game.totalRounds;
  return `${open}
    ${head}
    <h2>Scores</h2>
    ${last ? winnerLine(state) : ''}
    ${scoreboard(state)}
    ${advanceForm(state, last ? 'Back to town' : `Next question (${game.round + 1} of ${game.totalRounds})`)}
  </div>`;
}

/** A player's private stage for Trivia: the four answer buttons, then whether they got it right. */
function playerTriviaStage(state: RoomState, me: Player, game: TriviaGame, open: string): string {
  const head = `<p class="eyebrow">Trivia · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Get ready</h2>
      <p class="muted">You will pick the right answer to each question. Correct answers earn +100.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  const question = game.question;
  if (state.phase === 'prompt' && question) {
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <p class="muted">Answers open in a moment.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'answer' && question) {
    const current = ownValue(game.answers, me.id);
    const choices = question.options.map((option, i) =>
      `<form ws-send class="answer-form"><input type="hidden" name="t" value="trivia_answer"><input type="hidden" name="round" value="${game.round}"><input type="hidden" name="game" value="${game.serial}"><input type="hidden" name="choice" value="${i}"><button type="submit" class="answer-choice${current === i ? ' selected' : ''}" aria-pressed="${current === i}"><b>${ANSWER_LETTERS[i]}</b> ${esc(option)}</button></form>`,
    ).join('');
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <div class="answers">${choices}</div>
      <p class="vote-status">${current === undefined ? 'Pick one answer. You can change it until the host reveals.' : `You picked ${ANSWER_LETTERS[current]}. You can change it until the host reveals.`}</p>
      <p class="muted">+100 for a correct answer.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'reveal' && question && game.result) {
    const r = game.result;
    const mine = ownValue(r.points, me.id);
    const picked = ownValue(game.answers, me.id);
    const outcome = picked === undefined
      ? 'You did not answer.'
      : mine != null
        ? `You got it! <strong>+${fmtPoints(mine)}</strong>`
        : 'Not this time.';
    return `${open}
      ${head}
      <h2>${mine != null ? 'Correct!' : 'The answer'}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <p class="points">Correct answer: <strong>${ANSWER_LETTERS[question.answer]}. ${esc(question.options[question.answer])}</strong></p>
      <p class="points">${outcome}</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  const last = game.round >= game.totalRounds;
  return `${open}
    ${head}
    <h2>Scores</h2>
    ${last ? winnerLine(state) : ''}
    ${scoreboard(state, me.id)}
    <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    <p class="muted">${last ? 'Last round done. Waiting for the host to head back to town.' : 'Next question coming up.'}</p>
  </div>`;
}

function seatMascot(theme: RoomState['theme']): string {
  const hat = theme === 'christmas' ? 'santa' : theme === 'halloween' ? 'witch' : null;
  return `<span class="seat-mascot" aria-hidden="true"><img src="/art/toast-jam-body.webp" alt="">${hat ? `<img class="seat-hat" src="/art/hat-${hat}.webp" alt="">` : ''}</span>`;
}

function seatList(state: RoomState): string {
  const seats = Object.values(state.players);
  if (seats.length === 0) return '<p class="muted">The first toast hasn’t arrived yet.</p>';
  return `<ul class="seat-list" aria-label="Players">${seats.map((player) =>
    `<li>${seatMascot(state.theme)}<span><strong>${esc(player.name)}</strong><small>${player.online ? 'Ready' : 'Disconnected'}</small></span>${player.online ? '' : `<form ws-send class="kick-form"><input type="hidden" name="t" value="kick"><input type="hidden" name="id" value="${esc(player.id)}"><button type="submit" class="kick" aria-label="Remove ${esc(player.name)}">Remove</button></form>`}</li>`,
  ).join('')}</ul>`;
}

/** The winner line shown on the final score screen, including a tie. */
function winnerLine(state: RoomState): string {
  const players = Object.values(state.players);
  if (!players.length) return '';
  const top = [...players].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt || a.name.localeCompare(b.name))[0]!;
  const tied = players.filter((p) => p.score === top.score);
  if (top.score <= 0) return '';
  if (tied.length > 1) return `<p class="winner" role="status">It’s a tie: ${tied.map((p) => esc(p.name)).join(' and ')} at ${fmtPoints(top.score)}!</p>`;
  return `<p class="winner" role="status">${esc(top.name)} wins with ${fmtPoints(top.score)}!</p>`;
}

/**
 * What the game's own room chalks up before it starts: who it is for, how this many toasts line up
 * (one table, teams, heats), and the settings the host can choose. It reads the catalog, so a new
 * game gets its board by declaring itself there.
 */
export function chalkSetup(state: RoomState): string {
  const spec = specOf('hot-takes');
  const game = state.hotTakes;
  const n = Object.values(state.players).filter((p) => p.online).length;
  const l = lineup('hot-takes', n);
  const groups = l.groups.length > 0 ? ` (${l.groups.join(', ')})` : '';
  const rounds = spec.host.find((c) => c.key === 'rounds');
  const pickRounds = Array.from({ length: (rounds?.max ?? 12) - (rounds?.min ?? 3) + 1 }, (_, i) => (rounds?.min ?? 3) + i);
  const pack = spec.host.find((c) => c.key === 'pack');
  const choose = game
    ? `<form ws-send class="chalk-form" aria-label="Set up the game">
        <input type="hidden" name="t" value="set_game">
        <label>Mode <select name="mode" onchange="this.form.requestSubmit()">
          <option value="classic"${game.mode === 'classic' ? ' selected' : ''}>Classic</option>
          <option value="split"${game.mode === 'split' ? ' selected' : ''}>Split Decision</option>
        </select></label>
        <label>Rounds <select name="rounds" onchange="this.form.requestSubmit()">
          ${pickRounds.map((r) => `<option value="${r}"${game.totalRounds === r ? ' selected' : ''}>${r}</option>`).join('')}
        </select></label>
      </form>`
    : '';
  const auto = autoForm(state);
  return `<div class="chalk-setup" aria-label="Setup for ${esc(spec.title)}">
    <h3>${esc(spec.title)} · ${spec.players.min} to ${spec.players.soft} players, best ${spec.players.ideal[0]} to ${spec.players.ideal[1]}</h3>
    <p class="chalk-lineup${l.mode === 'too-few' || l.mode === 'too-many' ? ' warn' : ''}">${n} here: ${esc(l.note)}${l.mode === 'teams' || l.mode === 'heats' ? esc(groups) : ''}</p>
    <div class="chalk-controls">${choose}${auto}</div>
    ${pack ? `<dl class="chalk-pack"><dt>${esc(pack.label)}</dt><dd>${esc(String(pack.default))}, more packs on the way</dd></dl>` : ''}
  </div>`;
}

/** Host stage for Estimate It: lobby setup, question, count, answer and closest-guess reveal. */
function hostEstimateStage(state: RoomState, game: EstimateGame, open: string): string {
  const head = `<p class="eyebrow">Estimate It · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    const spec = specOf('estimate-it');
    const n = Object.values(state.players).filter((p) => p.online).length;
    const l = lineup('estimate-it', n);
    const picks = Array.from({ length: ESTIMATE_ROUND_RANGE.max - ESTIMATE_ROUND_RANGE.min + 1 }, (_, i) => ESTIMATE_ROUND_RANGE.min + i);
    return `${open}
      ${head}
      <h2>Lobby</h2>
      <p>${Object.keys(state.players).length} players ready · room ${esc(state.code)}</p>
      <div class="chalk-setup" aria-label="Setup for Estimate It">
        <h3>${esc(spec.title)} · ${spec.players.min} to ${spec.players.soft} players, best ${spec.players.ideal[0]} to ${spec.players.ideal[1]}</h3>
        <p class="chalk-lineup${l.mode === 'too-few' || l.mode === 'too-many' ? ' warn' : ''}">${n} here: ${esc(l.note)}</p>
        <div class="chalk-controls">
          <form ws-send class="chalk-form" aria-label="Set up the game">
            <input type="hidden" name="t" value="set_estimate">
            <label>Questions <select name="rounds" onchange="this.form.requestSubmit()">
              ${picks.map((r) => `<option value="${r}"${game.totalRounds === r ? ' selected' : ''}>${r}</option>`).join('')}
            </select></label>
          </form>
          ${autoForm(state)}
        </div>
        <dl class="chalk-pack"><dt>Content pack</dt><dd>Team classics, more packs on the way</dd></dl>
      </div>
      ${seatList(state)}
      ${advanceForm(state, 'Start round 1')}
    </div>`;
  }
  const question = game.question;
  if (state.phase === 'prompt' && question) {
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <p class="muted">Read it out on the call, then open estimates.</p>
      ${advanceForm(state, 'Open estimates')}
    </div>`;
  }
  if (state.phase === 'answer' && question) {
    const online = Object.values(state.players).filter((p) => p.online);
    const ids = new Set(online.map((p) => p.id));
    const guessed = Object.keys(game.guesses).filter((id) => ids.has(id)).length;
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <p class="status">${guessed} of ${online.length} estimated</p>
      <p class="muted">Phones type their closest guess. They can change it until you reveal.</p>
      ${advanceForm(state, 'Reveal estimates')}
    </div>`;
  }
  if (state.phase === 'reveal' && question && game.result) {
    const r = game.result;
    const rows = r.order.map((id, i) => {
      const p = playerOf(state, id);
      return `<li><span class="rank">${i + 1}.</span> ${esc(p?.name ?? 'Former player')} <strong>${fmtPoints(game.guesses[id]!)} ${esc(question.unit)}</strong> <span>+${fmtPoints(r.points[id] ?? 0)}</span></li>`;
    }).join('');
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <p class="points">Answer: <strong>${fmtPoints(question.answer)} ${esc(question.unit)}</strong></p>
      <ol class="leaderboard estimate-list">${rows || '<li class="muted">Nobody estimated.</li>'}</ol>
      ${advanceForm(state, 'Show scores')}
    </div>`;
  }
  const last = game.round >= game.totalRounds;
  return `${open}
    ${head}
    <h2>Scores</h2>
    ${last ? winnerLine(state) : ''}
    ${scoreboard(state)}
    ${advanceForm(state, last ? 'Back to town' : `Next question (${game.round + 1} of ${game.totalRounds})`)}
  </div>`;
}

/** A player's private stage for Estimate It: the number field, then the answer and their points. */
function playerEstimateStage(state: RoomState, me: Player, game: EstimateGame, open: string): string {
  const head = `<p class="eyebrow">Estimate It · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Get ready</h2>
      <p class="muted">Guess a number as close as you can. Closest guess earns +100, then 70, 40 and 10.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  const question = game.question;
  if (state.phase === 'prompt' && question) {
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <p class="muted">Estimates open in a moment.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'answer' && question) {
    const mine = ownValue(game.guesses, me.id);
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <form ws-send class="take-form estimate-form">
        <input type="hidden" name="t" value="estimate_submit">
        <input type="hidden" name="round" value="${game.round}">
        <input type="hidden" name="game" value="${game.serial}">
        <label>Your estimate <input name="value" type="number" inputmode="decimal" step="any" value="${mine !== undefined ? mine : ''}" required autocomplete="off"></label>
        <button type="submit">${mine === undefined ? 'Lock in estimate' : 'Update estimate'}</button>
      </form>
      <p class="vote-status">${mine === undefined ? 'Type a number. You can change it until the host reveals.' : `Your estimate is ${fmtPoints(mine)}. You can change it until the host reveals.`}</p>
      <p class="muted">Closest guess +100, then +70, +40, and +10 for the rest.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'reveal' && question && game.result) {
    const r = game.result;
    const mine = ownValue(game.guesses, me.id);
    const pts = ownValue(r.points, me.id);
    const howClose = mine === undefined ? 'You did not estimate.' : `Your guess: <strong>${fmtPoints(mine)} ${esc(question.unit)}</strong>, off by ${fmtPoints(Math.abs(mine - question.answer))}.`;
    return `${open}
      ${head}
      <h2>${pts === 100 ? 'Closest!' : 'The answer'}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <p class="points">Answer: <strong>${fmtPoints(question.answer)} ${esc(question.unit)}</strong></p>
      <p class="points">${howClose}</p>
      <p class="points">${pts === undefined ? '' : `You earned <strong>+${fmtPoints(pts)}</strong>.`}</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  const last = game.round >= game.totalRounds;
  return `${open}
    ${head}
    <h2>Scores</h2>
    ${last ? winnerLine(state) : ''}
    ${scoreboard(state, me.id)}
    <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    <p class="muted">${last ? 'Last round done. Waiting for the host to head back to town.' : 'Next question coming up.'}</p>
  </div>`;
}

/** The host screen's stage panel: lobby, prompt, counts, reveal and scores. */
export function hostStage(state: RoomState): string {
  const game = state.hotTakes;
  const open = `<div id="stage" hx-swap-oob="true" class="stage" data-room-theme="${state.theme}" data-phase-ends="${state.phaseEndsAt ?? ''}">`;
  if (state.game === 'trivia' && state.trivia) return hostTriviaStage(state, state.trivia, open);
  if (state.game === 'estimate-it' && state.estimate) return hostEstimateStage(state, state.estimate, open);
  if (state.game !== 'hot-takes' || !game) {
    const online = Object.values(state.players).filter((p) => p.online).length;
    const minHot = specOf('hot-takes').players.min;
    const minTrivia = specOf('trivia').players.min;
    const minEstimate = specOf('estimate-it').players.min;
    const canStart = online >= minHot;
    const canTrivia = online >= minTrivia;
    const canEstimate = online >= minEstimate;
    const notes = [
      canStart ? '' : `<p class="muted">Hot Takes needs at least ${minHot} toasts in town to start. ${minHot - online} more to go.</p>`,
      canTrivia ? '' : `<p class="muted">Trivia needs at least ${minTrivia} toasts in town to start.</p>`,
      canEstimate ? '' : `<p class="muted">Estimate It needs at least ${minEstimate} toasts in town to start.</p>`,
    ].join('');
    const vote = state.townEndsAt === null
      ? `<form ws-send class="vote-open"><input type="hidden" name="t" value="town_open"><label>Vote length <select name="seconds"><option value="15">15 seconds</option><option value="30">30 seconds</option><option value="45" selected>45 seconds</option><option value="90">90 seconds</option></select></label><button type="submit" class="primary">Start the vote</button></form>`
      : `<form ws-send class="vote-open"><input type="hidden" name="t" value="town_skip"><button type="submit" class="primary">Start the winning game now</button></form>`;
    return `${open}
      <p class="eyebrow">Host controls</p>
      <h2>${state.townEndsAt === null ? 'Walk the town, then start the vote' : 'The vote is open'}</h2>
      <p class="muted">${online === 0 ? 'Nobody is in town yet. Share the room code.' : `${online} in town. Stand in a glowing circle to vote for The Oven, The Library or the Windmill, or pick a game below.`}</p>
      ${vote}
      ${seatList(state)}
      <form ws-send class="theme-form">
        <input type="hidden" name="t" value="set_theme">
        <label>Room theme <select name="theme" onchange="this.form.requestSubmit()">
          <option value="oven"${state.theme === 'oven' ? ' selected' : ''}>The Oven</option>
          <option value="christmas"${state.theme === 'christmas' ? ' selected' : ''}>Christmas</option>
          <option value="halloween"${state.theme === 'halloween' ? ' selected' : ''}>Halloween</option>
        </select></label>
        <button type="submit">Apply theme</button>
      </form>
      <p class="eyebrow">Or pick for the room</p>
      ${notes}
      <div class="actions">
        <form ws-send><input type="hidden" name="t" value="start_hot_takes"><input type="hidden" name="mode" value="classic"><input type="hidden" name="game" value="${state.gameCount}"><button type="submit"${canStart ? '' : ' disabled'}>Start Hot Takes</button></form>
        <form ws-send><input type="hidden" name="t" value="start_hot_takes"><input type="hidden" name="mode" value="split"><input type="hidden" name="game" value="${state.gameCount}"><button type="submit"${canStart ? '' : ' disabled'}>Start Split Decision</button></form>
        <form ws-send><input type="hidden" name="t" value="start_trivia"><input type="hidden" name="game" value="${state.gameCount}"><button type="submit"${canTrivia ? '' : ' disabled'}>Start Trivia</button></form>
        <form ws-send><input type="hidden" name="t" value="start_estimate"><input type="hidden" name="game" value="${state.gameCount}"><button type="submit"${canEstimate ? '' : ' disabled'}>Start Estimate It</button></form>
      </div>
    </div>`;
  }
  const head = `<p class="eyebrow">${modeLabel(game.mode)} · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Lobby</h2>
      <p>${Object.keys(state.players).length} players ready · room ${esc(state.code)}</p>
      ${chalkSetup(state)}
      ${seatList(state)}
      ${advanceForm(state, 'Start round 1')}
    </div>`;
  }
  if (state.phase === 'prompt') {
    if (game.mode === 'split') {
      const player = game.authorId ? playerOf(state, game.authorId) : undefined;
      const author = player?.name ?? 'The author';
      if (!player || !player.online) {
        const online = Object.values(state.players).filter((p) => p.online).length;
        return `${open}
          ${head}
          <p class="eyebrow">Split Decision · Aim for a tie</p>
          <h2>${player ? `${esc(author)} dropped out` : 'Waiting for a writer'}</h2>
          <p class="muted">${online > 0
            ? 'The round can pass to the next player who is still here.'
            : 'Nobody is online right now. A player can reconnect to pick this round up.'}</p>
          ${online > 0 ? advanceForm(state, 'Pick an online writer') : ''}
        </div>`;
      }
      return `${open}
        ${head}
        <p class="eyebrow">Split Decision · Aim for a tie</p>
        <h2>${esc(author)} is writing a take</h2>
        <p class="muted">The take appears here as soon as it is written. The author sits out the vote.</p>
      </div>`;
    }
    return `${open}
      ${head}
      <h2>The take</h2>
      ${takeBlock(game.take, state)}
      <p class="muted">Read it out on the call, then open voting.</p>
      ${advanceForm(state, 'Open voting')}
    </div>`;
  }
  if (state.phase === 'answer') {
    const online = Object.values(state.players).filter((p) => p.online && (game.mode !== 'split' || p.id !== game.authorId));
    const eligibleIds = new Set(online.map((p) => p.id));
    const voted = Object.keys(game.votes).filter((id) => eligibleIds.has(id)).length;
    const eligible = online.length;
    return `${open}
      ${head}
      <h2>The take</h2>
      ${takeBlock(game.take, state)}
      <p class="status">${voted} of ${eligible} voted</p>
      <p class="muted">${game.mode === 'split' ? 'Votes stay hidden until the reveal.' : 'Agree or disagree on your phone.'}</p>
      ${advanceForm(state, 'Reveal result')}
    </div>`;
  }
  if (state.phase === 'reveal') {
    const r = game.result!;
    const total = r.agree + r.disagree;
    const ap = total ? Math.round((r.agree / total) * 100) : 0;
    const dp = total ? 100 - ap : 0;
    const author = r.authorId ? playerOf(state, r.authorId)?.name ?? 'Former player' : null;
    const perfect = r.mode === 'split' && total > 0 && r.agree === r.disagree;
    const roundPoints = [
      ...Object.entries(r.voterPoints).map(([id, pts]) => `${esc(playerOf(state, id)?.name ?? 'Former player')} +${fmtPoints(pts)}`),
      ...(r.authorId && r.authorPoints > 0 ? [`${esc(author!)} +${fmtPoints(r.authorPoints)} for the take`] : []),
    ].join(' · ');
    return `${open}
      ${head}
      ${perfect ? '<p class="dead-even">DEAD EVEN</p>' : ''}
      <h2>The take</h2>
      ${takeBlock(r.take, state)}
      <div class="bars">
        <div class="bar agree" style="--p:${ap}%"><span>Agree</span> <strong>${r.agree}</strong></div>
        <div class="bar disagree" style="--p:${dp}%"><span>Disagree</span> <strong>${r.disagree}</strong></div>
      </div>
      ${r.mode === 'split'
        ? `<p class="points">${esc(author!)} scores <strong>+${fmtPoints(r.authorPoints)}</strong> for this take${total === 0 ? ' (no votes)' : ''}.</p>`
        : `<p class="points">${total === 0 ? 'No votes this round.' : r.majority === null ? 'A tie: every voter read the room.' : `The room leaned ${r.majority}; the minority gets the bravery bonus.`}</p>`}
      ${roundPoints ? `<p class="round-points">${roundPoints}</p>` : ''}
      ${advanceForm(state, 'Show scores')}
    </div>`;
  }
  const next = game.round < game.totalRounds;
  return `${open}
    ${head}
    <h2>Scores</h2>
    ${next ? '' : winnerLine(state)}
    ${scoreboard(state)}
    ${advanceForm(state, next ? `Next take (${game.round + 1} of ${game.totalRounds})` : 'Back to town')}
  </div>`;
}

function voteForm(game: NonNullable<RoomState['hotTakes']>, choice: 'agree' | 'disagree', current: string | undefined, label: string): string {
  const selected = current === choice ? ' selected' : '';
  return `<form ws-send class="vote-form"><input type="hidden" name="t" value="vote"><input type="hidden" name="round" value="${game.round}"><input type="hidden" name="game" value="${game.serial}"><input type="hidden" name="choice" value="${choice}"><button type="submit" class="vote ${choice}${selected}" aria-pressed="${current === choice}"><span aria-hidden="true">${choice === 'agree' ? '✓' : '×'}</span>${label}</button></form>`;
}

/** A player's private stage panel: their controls, their vote, their points. */
export function playerStage(state: RoomState, pid: string | null): string {
  const me = pid ? playerOf(state, pid) : undefined;
  const open = `<div id="stage" hx-swap-oob="true" class="stage" data-room-theme="${state.theme}" data-phase-ends="${state.phaseEndsAt ?? ''}"${me ? ' data-joined="true"' : ''}>`;
  if (!pid || !me) {
    return `${open}<p class="muted">Join the room with your name to play.</p></div>`;
  }
  const game = state.hotTakes;
  if (state.game === 'trivia' && state.trivia) return playerTriviaStage(state, me, state.trivia, open);
  if (state.game === 'estimate-it' && state.estimate) return playerEstimateStage(state, me, state.estimate, open);
  if (state.game !== 'hot-takes' || !game) {
    return `${open}
      <div class="ready-seat">${seatMascot(state.theme)}<div><p class="eyebrow">You are in as ${esc(me.name)}</p><h2>You’re at the table</h2></div></div>
      <p class="muted">Waiting for the host to start the next game.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
      ${me.score > 0 ? scoreboard(state, me.id) : ''}
    </div>`;
  }
  const head = `<p class="eyebrow">${modeLabel(game.mode)} · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Get ready</h2>
      <p class="muted">${game.mode === 'split' ? 'You will write a take the room votes on, and vote on everyone else\'s.' : 'You will agree or disagree with the takes.'}</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'prompt') {
    if (game.mode === 'split') {
      const authorPlayer = playerOf(state, game.authorId ?? '');
      const author = authorPlayer?.name ?? 'someone';
      if (me.id === game.authorId) {
        return `${open}
          ${head}
          <h2>Write a take that splits the room</h2>
          <p class="muted">Too spicy and everyone disagrees. Too safe and everyone agrees. Aim for the middle.</p>
          <form ws-send class="take-form">
            <input type="hidden" name="t" value="submit_take">
            <input type="hidden" name="round" value="${game.round}">
            <input type="hidden" name="game" value="${game.serial}">
            <label>Your take <textarea name="text" maxlength="160" required rows="3"></textarea></label>
            <button type="submit">Submit take</button>
          </form>
          <p class="muted">You won't vote on your own take. A 50/50 split scores 300, 60/40 scores 240, unanimous scores 0.</p>
        </div>`;
      }
      if (!game.authorId || !authorPlayer || !authorPlayer.online) {
        return `${open}
          ${head}
          <h2>Waiting for a writer</h2>
          <p class="muted">The host will pick a player who is online.</p>
          <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
        </div>`;
      }
      return `${open}
        ${head}
        <h2>${esc(author)} is writing a take</h2>
        <p class="muted">Be ready to vote agree or disagree.</p>
        <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
      </div>`;
    }
    return `${open}
      ${head}
      <h2>Get ready to vote</h2>
      ${takeBlock(game.take, state)}
      <p class="muted">Voting opens in a moment.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'answer') {
    const isAuthor = game.mode === 'split' && me.id === game.authorId;
    const current = ownValue(game.votes, me.id);
    const controls = isAuthor
      ? `<p class="muted">You wrote this take, so you sit this vote out. Sit tight.</p>`
      : `<div class="votes">${voteForm(game, 'agree', current, 'Agree')}${voteForm(game, 'disagree', current, 'Disagree')}</div>
         <p class="vote-status">${current ? `You voted ${current === 'agree' ? 'Agree' : 'Disagree'}. You can change it until the host reveals.` : 'Pick agree or disagree. You can change your vote until the host reveals.'}</p>
         <p class="muted">Agree with the room for +100, stand in the brave minority for +150.</p>`;
    return `${open}
      ${head}
      <h2>The take</h2>
      ${takeBlock(game.take, state)}
      ${controls}
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'reveal') {
    const r = game.result!;
    const mine = ownValue(r.voterPoints, me.id);
    let earned: string;
    if (mine != null) {
      const total = r.agree + r.disagree;
      const why = r.majority === null ? 'a tie reads the room both ways' : ownValue(game.votes, me.id) === r.majority ? 'you read the room' : 'brave minority bonus';
      earned = `You earned <strong>+${fmtPoints(mine)}</strong> this round (${total === 0 ? 'no votes' : why}).`;
    } else if (r.mode === 'split' && me.id === r.authorId) {
      earned = `Your take scored <strong>+${fmtPoints(r.authorPoints)}</strong>${r.agree === r.disagree && r.votes > 0 ? ' for a DEAD EVEN split' : ''}.`;
    } else if (r.mode === 'split' && pid === game.authorId) {
      earned = 'You sat out your own take.';
    } else {
      earned = 'You did not vote this round.';
    }
    return `${open}
      ${head}
      <h2>${r.agree} Agree · ${r.disagree} Disagree</h2>
      ${takeBlock(r.take, state)}
      <p class="points">${earned}</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  const last = game.round >= game.totalRounds;
  return `${open}
    ${head}
    <h2>Scores</h2>
    ${last ? winnerLine(state) : ''}
    ${scoreboard(state, me.id)}
    <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    <p class="muted">${last ? 'Last round done. Waiting for the host to head back to town.' : 'Next take coming up.'}</p>
  </div>`;
}

export function hostUpdate(state: RoomState, now = Date.now()): string {
  return hostStage(state) + townState(state, null, now) + arenaState(state, null, now) + CLEAR_ERROR;
}

export function playerUpdate(state: RoomState, pid: string | null, now = Date.now()): string {
  return playerStage(state, pid) + townState(state, pid, now) + arenaState(state, pid, now) + CLEAR_ERROR;
}

/** One socket's pushed fragments: host, a phone, or the M0 counter page. */
export async function viewFor(state: RoomState, surface: string, pid: string | null, now = Date.now()): Promise<string> {
  if (surface === 'host') return hostUpdate(state, now);
  if (surface === 'play') return playerUpdate(state, pid, now);
  return roomUpdate(state);
}

/** Tells phones whether the host screen is there. Phones show it as a banner, so nobody waits in silence. */
export function hostAwayUpdate(away: boolean): string {
  return `<div id="host-away" hx-swap-oob="true" role="status"${away ? '' : ' hidden'}>The host screen is offline. The game carries on when it comes back.</div>`;
}

/** The host vote, shown on phones while it is open and hidden otherwise. It uses the shared modal. */
export function hostVoteUpdate(state: RoomState, viewerId: string | null): string {
  const e = state.election;
  if (!e) return '<div id="host-vote" hx-swap-oob="true" hidden></div>';
  const { counts } = electionTally(state);
  const mine = viewerId ? e.votes[viewerId] : undefined;
  const rows = Object.values(state.players)
    .filter((p) => p.online)
    .map((p) => `<form ws-send><input type="hidden" name="t" value="vote_host"><input type="hidden" name="candidate" value="${esc(p.id)}"><button type="submit" class="tm-row${mine === p.id ? ' picked' : ''}"${mine === p.id ? ' aria-pressed="true"' : ''}><span>${esc(p.name)}</span><small>${counts[p.id] ?? 0}</small></button></form>`)
    .join('');
  return `<div id="host-vote" hx-swap-oob="true" role="dialog" aria-modal="true" aria-label="Choose a new host" class="tm" data-since="${e.since}"><div class="tm-card"><h2>The host left</h2><p>Who should host next? The most votes wins, once more than half of us agree.</p>${rows}<div class="tm-actions"><button type="button" class="tm-secondary" data-dismiss>Not now</button></div></div></div>`;
}

/** Tells the winner they are the host and carries the new key; only their own phone ever gets it. */
export function hostPromoUpdate(code: string, key: string): string {
  return `<div id="host-promo" hx-swap-oob="true" role="dialog" aria-modal="true" aria-label="You are the new host" class="tm" data-code="${esc(code)}" data-key="${esc(key)}"><div class="tm-card"><h2>You are the new host</h2><p>Open the host screen on this device to run the room.</p><div class="tm-actions"><button type="button" class="tm-primary">Open the host screen</button><button type="button" class="tm-secondary" data-dismiss>Not now</button></div></div></div>`;
}

export function errorUpdate(text: string): string {
  return `<div id="toast-error" hx-swap-oob="innerHTML" role="alert">${esc(text)}</div>`;
}
