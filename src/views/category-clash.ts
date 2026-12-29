// Category Clash view: the host's category board and clue, and the phone answer/wager form.

import { gameStateOf } from '../game-state.ts';
import { categoryClashPackById, clashClueOrder, type CategoryClashPack } from '../category-clash.ts';
import { type CategoryClashGame, type CategoryClashResult, type Player, type RoomState } from '../state-types.ts';
import { ownValue, playerOf } from '../helpers.ts';
import {
  advanceForm, chalkSetup, esc, fmtPoints, progress, scoreboard, seatList, spectatorStage, watchForm, winnerLine, type GameView } from './shared.ts';

function gameOf(state: RoomState): CategoryClashGame {
  return gameStateOf<CategoryClashGame>(state, 'category-clash')!;
}

function boardHtml(state: RoomState, game: CategoryClashGame, pack: CategoryClashPack): string {
  const all = clashClueOrder(pack);
  const order = game.order ? game.order.map((id) => all.find((clue) => clue.id === id)!) : all;
  const indexOf = new Map(order.map((clue, i) => [clue.id, i]));
  const inReveal = state.phase === 'reveal' || state.phase === 'score';
  const onBoard = pack.categories.filter((c) => !game.board || game.board.includes(c.title));
  const cols = onBoard.map((category) => {
    const cells = [...category.clues].sort((a, b) => a.value - b.value).map((clue) => {
      const index = indexOf.get(clue.id) ?? -1;
      const played = index >= 0 && (index < game.round - 1 || (index === game.round - 1 && inReveal));
      const current = index === game.round - 1 && !played;
      return `<span class="clash-cell${played ? ' used' : ''}${current ? ' current' : ''}"${current ? ' aria-current="true"' : ''}>${clue.value}</span>`;
    }).join('');
    return `<div class="clash-col"><div class="clash-cat">${esc(category.title)}</div>${cells}</div>`;
  }).join('');
  return `<div class="clash-board" role="group" aria-label="Category board" style="--cats:${onBoard.length}">${cols}</div>`;
}

function answerSummary(state: RoomState, game: CategoryClashGame, result: CategoryClashResult): string {
  const entries = Object.entries(result.answers);
  if (!entries.length) return '<p class="muted">Nobody answered.</p>';
  const rows = entries.map(([id, answer]) => {
    const correct = result.correctIds.includes(id);
    const pts = ownValue(result.points, id) ?? 0;
    const fastest = result.fastestId === id ? ' · fastest' : '';
    const score = pts > 0 ? `+${fmtPoints(pts)}` : pts < 0 ? fmtPoints(pts) : '0';
    const wager = result.wagerRound ? ` · wagered ${result.wagers[id] ?? game.clue?.value ?? 0}` : '';
    return `<li class="${correct ? 'correct' : 'wrong'}"><span class="rank">${correct ? '✓' : '×'}</span> <strong>${esc(playerOf(state, id)?.name ?? 'Former player')}</strong> <span>${esc(answer.text)}</span> <em>${score}${fastest}${wager}</em></li>`;
  }).join('');
  return `<ol class="clash-results leaderboard">${rows}</ol>`;
}

function host(state: RoomState, open: string): string {
  const game = gameOf(state);
  const pack = categoryClashPackById(game.pack);
  const head = `<p class="eyebrow">Category Clash · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Lobby</h2>
      <p>${Object.keys(state.players).length} players ready · room ${esc(state.code)}</p>
      ${chalkSetup(state, 'category-clash')}
      ${seatList(state)}
      ${advanceForm(state, 'Start clue 1')}
    </div>`;
  }
  const clue = game.clue;
  const board = boardHtml(state, game, pack);
  const wagerRound = game.wagers && game.round === game.totalRounds;
  if (state.phase === 'prompt' && clue) {
    return `${open}
      ${head}
      ${board}
      <p class="clash-meta"><strong>${esc(clue.category)}</strong> for ${clue.value}</p>
      <blockquote class="take question">${esc(clue.text)}</blockquote>
      <p class="muted">${wagerRound ? 'Final clue — phones may wager before answering. ' : ''}Read it out on the call, then open answers.</p>
      ${advanceForm(state, 'Open answers')}
    </div>`;
  }
  if (state.phase === 'answer' && clue) {
    const online = Object.values(state.players).filter((p) => p.online && !p.watching);
    const ids = new Set(online.map((p) => p.id));
    const answered = Object.keys(game.answers).filter((id) => ids.has(id)).length;
    return `${open}
      ${head}
      ${board}
      <p class="clash-meta"><strong>${esc(clue.category)}</strong> for ${clue.value}</p>
      <blockquote class="take question">${esc(clue.text)}</blockquote>
      <p class="status">${answered} of ${online.length} answered</p>
      <p class="muted">${wagerRound ? 'Final clue — wagers are open. ' : ''}Phones type their answer. Fastest correct gets the full value; other correct answers get half.</p>
      ${advanceForm(state, 'Reveal answers')}
    </div>`;
  }
  if (state.phase === 'reveal' && clue && game.result) {
    return `${open}
      ${head}
      ${board}
      <p class="clash-meta"><strong>${esc(clue.category)}</strong> for ${clue.value}</p>
      <blockquote class="take question">${esc(clue.text)}</blockquote>
      <p class="points">Answer: <strong>${esc(clue.answer)}</strong></p>
      ${answerSummary(state, game, game.result)}
      ${advanceForm(state, 'Show scores')}
    </div>`;
  }
  const last = game.round >= game.totalRounds;
  return `${open}
    ${head}
    <h2>Scores</h2>
    ${last ? winnerLine(state) : ''}
    ${scoreboard(state)}
    ${advanceForm(state, last ? 'Back to town' : `Next clue (${game.round + 1} of ${game.totalRounds})`)}
  </div>`;
}

function player(state: RoomState, me: Player, open: string): string {
  if (me.watching) return spectatorStage(state, me, 'Category Clash', open);
  const game = gameOf(state);
  const head = `<p class="eyebrow">Category Clash · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Get ready</h2>
      <p class="muted">Type the answer to each clue. Fastest correct gets the full value; other correct answers get half.${game.wagers ? ' The final clue lets you wager.' : ''}</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
      ${watchForm()}
    </div>`;
  }
  const clue = game.clue;
  const wagerRound = game.wagers && game.round === game.totalRounds;
  if (state.phase === 'prompt' && clue) {
    return `${open}
      ${head}
      <p class="clash-meta"><strong>${esc(clue.category)}</strong> for ${clue.value}</p>
      <blockquote class="take question">${esc(clue.text)}</blockquote>
      <p class="muted">Answers open in a moment.${wagerRound ? ' Wagers open with them.' : ''}</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'answer' && clue) {
    const current = ownValue(game.answers, me.id);
    const cap = Math.max(500, me.score);
    const wagerField = wagerRound
      ? `<label>Wager (0 to ${cap}) <input name="value" type="number" inputmode="numeric" min="0" max="${cap}" step="1" value="${current?.wager ?? clue.value}" required></label>`
      : '';
    return `${open}
      ${head}
      <p class="clash-meta"><strong>${esc(clue.category)}</strong> for ${clue.value}</p>
      <blockquote class="take question">${esc(clue.text)}</blockquote>
      <form ws-send class="take-form clash-answer-form">
        <input type="hidden" name="t" value="act">
        <input type="hidden" name="action" value="answer">
        <input type="hidden" name="round" value="${game.round}">
        <input type="hidden" name="game" value="${game.serial}">
        <label>Your answer <input name="text" maxlength="120" value="${current ? esc(current.text) : ''}" required autocomplete="off"></label>
        ${wagerField}
        <button type="submit">${current ? 'Update answer' : 'Lock in answer'}</button>
      </form>
      <p class="vote-status">${current ? `Locked in: ${esc(current.text)}${wagerRound ? ` (wager ${current.wager})` : ''}. You can change it until the host reveals.` : `Type the answer. Fastest correct gets ${clue.value}; other correct answers get ${Math.ceil(clue.value / 2)}.`}</p>
      ${wagerRound ? '<p class="muted">Final clue: correct adds your wager; wrong loses at most your score.</p>' : ''}
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'reveal' && clue && game.result) {
    const r = game.result;
    const mine = ownValue(r.answers, me.id);
    const points = ownValue(r.points, me.id);
    const correct = r.correctIds.includes(me.id);
    const outcome = !mine
      ? 'You did not answer.'
      : r.wagerRound
        ? `You wagered ${r.wagers[me.id] ?? clue.value} and ${correct ? `won <strong>+${fmtPoints(points ?? 0)}</strong>` : `lost <strong>${fmtPoints(points ?? 0)}</strong>`}.`
        : correct
          ? r.fastestId === me.id
            ? `Fastest correct! <strong>+${fmtPoints(points ?? 0)}</strong>`
            : `Correct! <strong>+${fmtPoints(points ?? 0)}</strong>`
          : 'Not this time.';
    return `${open}
      ${head}
      <h2>${correct ? 'Correct!' : 'The answer'}</h2>
      <p class="clash-meta"><strong>${esc(clue.category)}</strong> for ${clue.value}</p>
      <blockquote class="take question">${esc(clue.text)}</blockquote>
      <p class="points">Answer: <strong>${esc(clue.answer)}</strong></p>
      <p class="points">${outcome}</p>
      ${mine ? `<p class="muted">You answered: ${esc(mine.text)}</p>` : ''}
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
    <p class="muted">${last ? 'Last clue done. Waiting for the host to head back to town.' : 'Next clue coming up.'}</p>
  </div>`;
}

export const categoryClashView: GameView = { host, player };
