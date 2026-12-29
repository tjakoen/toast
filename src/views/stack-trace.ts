// Name That Stack Trace view: the host board and phone answer panel for error snippets.

import { gameStateOf } from '../game-state.ts';
import { type Player, type RoomState, type StackTraceGame } from '../state-types.ts';
import { ownValue } from '../helpers.ts';
import type { StackQuestion } from '../stack-trace.ts';
import {
  ANSWER_LETTERS, advanceForm, chalkSetup, esc, fmtPoints, progress, scoreboard, seatList,
  spectatorStage, watchForm, winnerLine, type GameView } from './shared.ts';

function gameOf(state: RoomState): StackTraceGame {
  return gameStateOf<StackTraceGame>(state, 'stack-trace')!;
}

function stackOptions(question: StackQuestion, counts?: number[], correct?: number): string {
  return `<ol class="trivia-answers${counts ? ' reveal' : ''}">${question.options.map((option, i) =>
    `<li${correct === i ? ' class="correct"' : ''}><span class="letter">${ANSWER_LETTERS[i]}</span><span class="opt">${esc(option)}</span>${counts ? `<strong class="count">${counts[i] ?? 0}</strong>` : ''}</li>`,
  ).join('')}</ol>`;
}

function errorBlock(question: StackQuestion): string {
  return `<p class="stack-prompt">${esc(question.prompt)}</p><pre class="stack-error" aria-label="Error snippet"><code>${esc(question.code)}</code></pre>`;
}

function host(state: RoomState, open: string): string {
  const game = gameOf(state);
  const head = `<p class="eyebrow">Name That Stack Trace · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Lobby</h2>
      <p>${Object.keys(state.players).length} players ready · room ${esc(state.code)}</p>
      ${chalkSetup(state, 'stack-trace')}
      ${seatList(state)}
      ${advanceForm(state, 'Start trace 1')}
    </div>`;
  }
  const question = game.question;
  if (state.phase === 'prompt' && question) {
    return `${open}
      ${head}
      <h2>Trace ${game.round}</h2>
      ${errorBlock(question)}
      ${stackOptions(question)}
      <p class="muted">Read it out on the call, then open answers.</p>
      ${advanceForm(state, 'Open answers')}
    </div>`;
  }
  if (state.phase === 'answer' && question) {
    const online = Object.values(state.players).filter((p) => p.online && !p.watching);
    const ids = new Set(online.map((p) => p.id));
    const answered = Object.keys(game.answers).filter((id) => ids.has(id)).length;
    return `${open}
      ${head}
      <h2>Trace ${game.round}</h2>
      ${errorBlock(question)}
      ${stackOptions(question)}
      <p class="status">${answered} of ${online.length} answered</p>
      <p class="muted">Pick the language or framework on your phone. They can change it until you reveal.</p>
      ${advanceForm(state, 'Reveal answer')}
    </div>`;
  }
  if (state.phase === 'reveal' && question && game.result) {
    const r = game.result;
    return `${open}
      ${head}
      <h2>Trace ${game.round}</h2>
      ${errorBlock(question)}
      <div class="answer-reveal">
      ${stackOptions(question, r.counts, question.answer)}
      <p class="points">Correct answer: <strong>${ANSWER_LETTERS[question.answer]}. ${esc(question.options[question.answer])}</strong></p>
      <p class="points">${r.correctIds.length === 0 ? 'Nobody got it right.' : `${r.correctIds.length} got it right: +100 each, more for speed.`}</p>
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
    ${advanceForm(state, last ? 'Back to town' : `Next trace (${game.round + 1} of ${game.totalRounds})`)}
  </div>`;
}

function player(state: RoomState, me: Player, open: string): string {
  if (me.watching) return spectatorStage(state, me, 'Name That Stack Trace', open);
  const game = gameOf(state);
  const head = `<p class="eyebrow">Name That Stack Trace · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Get ready</h2>
      <p class="muted">You will guess the language or framework from each error snippet. Correct answers earn +100.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
      ${watchForm()}
    </div>`;
  }
  const question = game.question;
  if (state.phase === 'prompt' && question) {
    return `${open}
      ${head}
      <h2>Trace ${game.round}</h2>
      ${errorBlock(question)}
      <p class="muted">Answers open in a moment.</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    </div>`;
  }
  if (state.phase === 'answer' && question) {
    const current = ownValue(game.answers, me.id);
    const choices = question.options.map((option, i) =>
      `<form ws-send class="answer-form"><input type="hidden" name="t" value="act"><input type="hidden" name="action" value="answer"><input type="hidden" name="round" value="${game.round}"><input type="hidden" name="game" value="${game.serial}"><input type="hidden" name="choice" value="${i}"><button type="submit" class="answer-choice${current === i ? ' selected' : ''}" aria-pressed="${current === i}"><b>${ANSWER_LETTERS[i]}</b> ${esc(option)}</button></form>`,
    ).join('');
    return `${open}
      ${head}
      <h2>Trace ${game.round}</h2>
      ${errorBlock(question)}
      <div class="answers">${choices}</div>
      <p class="vote-status">${current === undefined ? 'Pick one answer. You can change it until the host reveals.' : `You picked ${ANSWER_LETTERS[current]}. You can change it until the host reveals.`}</p>
      <p class="muted">+100 for the right language or framework.</p>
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
      ${errorBlock(question)}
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
    <p class="muted">${last ? 'Last trace done. Waiting for the host to head back to town.' : 'Next trace coming up.'}</p>
  </div>`;
}

export const stackTraceView: GameView = { host, player };
