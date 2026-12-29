// Trivia view: the host board and the phone answer panel.

import { gameStateOf } from '../game-state.ts';
import { type Player, type RoomState, type TriviaGame } from '../state-types.ts';
import { ownValue } from '../helpers.ts';
import type { TriviaQuestion } from '../trivia.ts';
import {
  ANSWER_LETTERS, advanceForm, chalkSetup, esc, fmtPoints, progress, scoreboard, seatList,
  spectatorStage, watchForm, winnerLine, type GameView } from './shared.ts';

function gameOf(state: RoomState): TriviaGame {
  return gameStateOf<TriviaGame>(state, 'trivia')!;
}

/** The four options on the host board. Counts and the correct mark appear only on the reveal. */
function triviaOptions(question: TriviaQuestion, counts?: number[], correct?: number): string {
  return `<ol class="trivia-answers${counts ? ' reveal' : ''}">${question.options.map((option, i) =>
    `<li${correct === i ? ' class="correct"' : ''}><span class="letter">${ANSWER_LETTERS[i]}</span><span class="opt">${esc(option)}</span>${counts ? `<strong class="count">${counts[i] ?? 0}</strong>` : ''}</li>`,
  ).join('')}</ol>`;
}

function host(state: RoomState, open: string): string {
  const game = gameOf(state);
  const head = `<p class="eyebrow">Trivia · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Lobby</h2>
      <p>${Object.keys(state.players).length} players ready · room ${esc(state.code)}</p>
      ${chalkSetup(state, 'trivia')}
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
    const online = Object.values(state.players).filter((p) => p.online && !p.watching);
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
      <div class="answer-reveal">
      ${triviaOptions(question, r.counts, question.answer)}
      <p class="points">Correct answer: <strong>${ANSWER_LETTERS[question.answer]}. ${esc(question.options[question.answer])}</strong></p>
      <p class="points">${r.correctIds.length} got it right: +100 each, more for speed.</p>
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
  if (me.watching) return spectatorStage(state, me, 'Trivia', open);
  const game = gameOf(state);
  const head = `<p class="eyebrow">Trivia · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Get ready</h2>
      <p class="muted">You will pick the right answer to each question. Correct answers earn +100.</p>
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

export const triviaView: GameView = { host, player };
