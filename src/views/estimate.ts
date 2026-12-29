// Estimate It view: the host board and the phone numeric-estimate panel.

import { gameStateOf } from '../game-state.ts';
import { type EstimateGame, type EstimateResult, type Player, type RoomState } from '../state-types.ts';
import { ownValue, playerOf } from '../helpers.ts';
import {
  advanceForm, chalkSetup, esc, fmtPoints, progress, scoreboard, seatList, spectatorStage,
  watchForm, winnerLine, type GameView } from './shared.ts';

function gameOf(state: RoomState): EstimateGame {
  return gameStateOf<EstimateGame>(state, 'estimate-it')!;
}

function unitLabel(question: { unit: string }, answer: number): string {
  return question.unit ? `${fmtPoints(answer)} ${esc(question.unit)}` : fmtPoints(answer);
}

function host(state: RoomState, open: string): string {
  const game = gameOf(state);
  const head = `<p class="eyebrow">Estimate It · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Lobby</h2>
      <p>${Object.keys(state.players).length} players ready · room ${esc(state.code)}</p>
      ${chalkSetup(state, 'estimate-it')}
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
    const online = Object.values(state.players).filter((p) => p.online && !p.watching);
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
    const r: EstimateResult = game.result;
    const rows = r.order.map((id, i) => {
      const p = playerOf(state, id);
      const guess = game.guesses[id]!;
      return `<li><span class="rank">${i + 1}.</span> ${esc(p?.name ?? 'Former player')} <strong>${unitLabel(question, guess)}</strong> <span>+${fmtPoints(r.points[id] ?? 0)}</span></li>`;
    }).join('');
    return `${open}
      ${head}
      <h2>Question ${game.round}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <div class="answer-reveal">
      <p class="points">Answer: <strong>${unitLabel(question, question.answer)}</strong></p>
      <ol class="leaderboard estimate-list">${rows || '<li class="muted">Nobody estimated.</li>'}</ol>
      </div>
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

function player(state: RoomState, me: Player, open: string): string {
  if (me.watching) return spectatorStage(state, me, 'Estimate It', open);
  const game = gameOf(state);
  const head = `<p class="eyebrow">Estimate It · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Get ready</h2>
      <p class="muted">Guess a number as close as you can. Closest guess earns +100, then 70, 40 and 10.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
      ${watchForm()}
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
        <input type="hidden" name="t" value="act">
        <input type="hidden" name="action" value="estimate">
        <input type="hidden" name="round" value="${game.round}">
        <input type="hidden" name="game" value="${game.serial}">
        <label>Your estimate <input name="value" type="number" inputmode="decimal" step="any" min="-1000000000" max="1000000000" value="${mine !== undefined ? mine : ''}" required autocomplete="off"></label>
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
    const howClose = mine === undefined
      ? 'You did not estimate.'
      : `Your guess: <strong>${unitLabel(question, mine)}</strong>, off by ${fmtPoints(Math.abs(mine - question.answer))}.`;
    return `${open}
      ${head}
      <h2>${pts === 100 ? 'Closest!' : 'The answer'}</h2>
      <blockquote class="take question">${esc(question.text)}</blockquote>
      <p class="points">Answer: <strong>${unitLabel(question, question.answer)}</strong></p>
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

export const estimateView: GameView = { host, player };
