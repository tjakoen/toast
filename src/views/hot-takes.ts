// Hot Takes view: the host board and the phone panel. Knows only this game's state shape.

import { gameStateOf } from '../game-state.ts';
import { type HotTakesGame, type Player, type RoomState } from '../state-types.ts';
import { ownValue, playerOf } from '../helpers.ts';
import {
  advanceForm, chalkSetup, esc, fmtPoints, modeLabel, progress, scoreboard, seatList,
  spectatorStage, takeBlock, watchForm, winnerLine, type GameView } from './shared.ts';

function gameOf(state: RoomState): HotTakesGame {
  return gameStateOf<HotTakesGame>(state, 'hot-takes')!;
}

function voteForm(game: HotTakesGame, choice: 'agree' | 'disagree', current: string | undefined, label: string): string {
  const selected = current === choice ? ' selected' : '';
  return `<form ws-send class="vote-form"><input type="hidden" name="t" value="act"><input type="hidden" name="action" value="vote"><input type="hidden" name="round" value="${game.round}"><input type="hidden" name="game" value="${game.serial}"><input type="hidden" name="choice" value="${choice}"><button type="submit" class="vote ${choice}${selected}" aria-pressed="${current === choice}"><span aria-hidden="true">${choice === 'agree' ? '✓' : '×'}</span>${label}</button></form>`;
}

function guessForm(game: HotTakesGame, choice: 'agree' | 'disagree', current: string | undefined, label: string): string {
  const selected = current === choice ? ' selected' : '';
  return `<form ws-send class="vote-form"><input type="hidden" name="t" value="act"><input type="hidden" name="action" value="guess"><input type="hidden" name="round" value="${game.round}"><input type="hidden" name="game" value="${game.serial}"><input type="hidden" name="choice" value="${choice}"><button type="submit" class="guess ${choice}${selected}" aria-pressed="${current === choice}">${label}</button></form>`;
}

function host(state: RoomState, open: string): string {
  const game = gameOf(state);
  const head = `<p class="eyebrow">${modeLabel(game.mode)} · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Lobby</h2>
      <p>${Object.keys(state.players).length} players ready · room ${esc(state.code)}</p>
      ${chalkSetup(state, 'hot-takes')}
      ${seatList(state)}
      ${advanceForm(state, 'Start round 1')}
    </div>`;
  }
  if (state.phase === 'prompt') {
    if (game.mode === 'split') {
      const player = game.authorId ? playerOf(state, game.authorId) : undefined;
      const author = player?.name ?? 'The author';
      if (!player || !player.online) {
        const online = Object.values(state.players).filter((p) => p.online && !p.watching).length;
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
        <p class="muted">The take appears here as soon as it is written. The author sits out the vote. If they are away, skip to the next writer.</p>
        ${advanceForm(state, 'Skip author')}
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
    const online = Object.values(state.players).filter((p) => p.online && !p.watching && (game.mode !== 'split' || p.id !== game.authorId));
    const eligibleIds = new Set(online.map((p) => p.id));
    const voted = Object.keys(game.votes).filter((id) => eligibleIds.has(id) && ownValue(game.guesses ?? {}, id) !== undefined).length;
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
      ${perfect ? '<div class="answer-reveal"><p class="dead-even">DEAD EVEN</p></div>' : ''}
      <h2>The take</h2>
      ${takeBlock(r.take, state)}
      <div class="answer-reveal">
      <div class="bars">
        <div class="bar agree" style="--p:${ap}%"><span>Agree</span> <strong>${r.agree}</strong></div>
        <div class="bar disagree" style="--p:${dp}%"><span>Disagree</span> <strong>${r.disagree}</strong></div>
      </div>
      ${r.mode === 'split'
        ? `<p class="points">${esc(author!)} scores <strong>+${fmtPoints(r.authorPoints)}</strong> for this take${total === 0 ? ' (no votes)' : ''}.</p>`
        : `<p class="points">${total === 0 ? 'No votes this round.' : r.majority === null ? 'A dead even room, so no guess scores.' : `The room leaned ${r.majority}. Everyone who called it gets 100.`}</p>`}
      ${roundPoints ? `<p class="round-points">${roundPoints}</p>` : ''}
      </div>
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

function player(state: RoomState, me: Player, open: string): string {
  if (me.watching) return spectatorStage(state, me, 'Hot Takes', open);
  const game = gameOf(state);
  const head = `<p class="eyebrow">${modeLabel(game.mode)} · ${progress(game)}</p>`;
  if (state.phase === 'lobby') {
    return `${open}
      ${head}
      <h2>Get ready</h2>
      <p class="muted">${game.mode === 'split' ? 'You will write a take the room votes on, and vote on everyone else\'s.' : 'You will agree or disagree with the takes.'}</p>
      <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
      ${watchForm()}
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
            <input type="hidden" name="t" value="act">
            <input type="hidden" name="action" value="take">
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
    const guess = ownValue(game.guesses ?? {}, me.id);
    const controls = isAuthor
      ? `<p class="muted">You wrote this take, so you sit this vote out. Sit tight.</p>`
      : `<div class="votes">${voteForm(game, 'agree', current, 'Agree')}${voteForm(game, 'disagree', current, 'Disagree')}</div>
         <p class="vote-status">${current ? `You voted ${current === 'agree' ? 'Agree' : 'Disagree'}.` : 'What do you think?'}</p>
         <p>What will most of the room say?</p>
         <div class="votes">${guessForm(game, 'agree', guess, 'Most agree')}${guessForm(game, 'disagree', guess, 'Most disagree')}</div>
         <p class="muted">${current && guess ? 'Both are in.' : 'Pick both.'} A right guess scores 100. Your own vote scores nothing, so say what you think.</p>`;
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
      const why = r.majority === null ? 'a dead even room' : mine > 0 ? 'you called the room' : 'the room went the other way';
      earned = `You earned <strong>+${fmtPoints(mine)}</strong> this round (${total === 0 ? 'no votes' : why}).`;
    } else if (r.mode === 'split' && me.id === r.authorId) {
      earned = `Your take scored <strong>+${fmtPoints(r.authorPoints)}</strong>${r.agree === r.disagree && r.votes > 0 ? ' for a DEAD EVEN split' : ''}.`;
    } else if (r.mode === 'split' && me.id === game.authorId) {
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

export const hotTakesView: GameView = { host, player };
