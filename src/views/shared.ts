// Shared HTML pieces for every game view. A game's view module only describes its own board and
// phone panel; the roster, scoring, setup form, timers and podium live here.

import { activeGameState } from '../game-state.ts';
import { CATALOG, lineup, specOf } from '../games.ts';
import { packChoices } from '../packs.ts';
import charsData from '../../assets/art/chars.json';
import hatsData from '../../assets/art/hats.json';
import { DEFAULT_AVATAR, cleanAvatar, type GameId, type Player, type RoomState } from '../state-types.ts';
import { ownValue, playerOf } from '../helpers.ts';
import { PLAYABLE } from '../modules/index.ts';

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Scores are exact; the screen shows at most one decimal place. */
export function fmtPoints(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function scoreboard(state: RoomState, highlightId: string | null = null): string {
  // What this round added, read from the running game's result.
  const result = (state.phase === 'score' ? activeGameState(state) : null) as
    { result?: { points?: Record<string, number>; voterPoints?: Record<string, number>; authorId?: string | null; authorPoints?: number } | null } | null;
  const gained = (id: string): number => {
    const r = result?.result;
    if (!r) return 0;
    return (ownValue(r.points ?? r.voterPoints ?? {}, id) ?? 0) + (r.authorId === id ? r.authorPoints ?? 0 : 0);
  };
  // Players who only watch are listed last and take no rank, so a spectator never sits at 9th place.
  let place = 0;
  const rows = Object.values(state.players)
    .sort((a, b) => Number(a.watching) - Number(b.watching) || b.score - a.score || a.joinedAt - b.joinedAt || a.name.localeCompare(b.name))
    .map((p) => {
      const rank = p.watching ? '&ndash;' : `${++place}.`;
      const you = p.id === highlightId ? ' <span class="you">you</span>' : '';
      const offline = p.online ? '' : ' <span class="muted">offline</span>';
      const watching = p.watching ? ' <span class="muted">watching</span>' : '';
      return `<li class="${p.id === highlightId ? 'you' : ''}" data-score="${p.score}" data-gain="${gained(p.id)}"><span class="rank">${rank}</span> ${esc(p.name)}${you}${offline}${watching} ${gained(p.id) ? `<span class="gain">${gained(p.id) > 0 ? '+' : ''}${fmtPoints(gained(p.id))}</span> ` : ''}<strong>${fmtPoints(p.score)}</strong></li>`;
    })
    .join('');
  return `<ol class="leaderboard">${rows}</ol>`;
}

export function progress(game: { round: number; totalRounds: number }): string {
  return `Round ${game.round} of ${game.totalRounds}`;
}

export function modeLabel(mode: 'classic' | 'split'): string {
  return mode === 'split' ? 'Split Decision' : 'Hot Takes';
}

export function takeBlock(take: { text: string; authorId: string | null } | null, state: RoomState): string {
  if (!take) return '';
  const by = take.authorId == null
    ? ''
    : `<p class="byline">Written by ${esc(playerOf(state, take.authorId)?.name ?? 'a former player')}</p>`;
  return `<blockquote class="take">${esc(take.text)}</blockquote>${by}`;
}

export function advanceForm(state: RoomState, label: string): string {
  const current = activeGameState<{ round?: number; serial?: number }>(state);
  const round = current?.round ?? 0;
  const game = current?.serial ?? 0;
  return `<form ws-send><input type="hidden" name="t" value="advance"><input type="hidden" name="phase" value="${state.phase}"><input type="hidden" name="round" value="${round}"><input type="hidden" name="game" value="${game}"><button type="submit">${label}</button></form>`;
}

/** Host switch for the phase timer. On by default; off means only the host button moves the game. */
export function autoForm(state: RoomState): string {
  const on = state.autoAdvance !== false;
  const reveal = state.autoReveal !== false;
  return `<form ws-send class="chalk-form auto-form" aria-label="Auto advance"><input type="hidden" name="t" value="set_auto"><label>Auto-advance <select name="on" onchange="this.form.requestSubmit()"><option value="1"${on ? ' selected' : ''}>On</option><option value="0"${on ? '' : ' selected'}>Off</option></select></label></form>
    <form ws-send class="chalk-form auto-form" aria-label="Auto reveal"><input type="hidden" name="t" value="set_auto_reveal"><label>Reveal when all voted <select name="on" onchange="this.form.requestSubmit()"><option value="1"${reveal ? ' selected' : ''}>On</option><option value="0"${reveal ? '' : ' selected'}>Off</option></select></label></form>`;
}

export const ANSWER_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface CharAnchor { w: number; cut: number; crownX?: number; crownY?: number }
interface HatFit { w: number; sink: number; dx: number }
const CHARS = charsData as Record<string, CharAnchor>;
const HATS = hatsData as unknown as Record<string, HatFit>;
const MASCOT_W = 42; // px, the width of .seat-mascot in oven.css

/** A small toast for a seat: the player's own toast, wearing their hat or else the room's season hat.
 * The hat is placed from the same crown anchors the town uses, so it sits on the head and never floats. */
export function seatMascot(theme: RoomState['theme'], avatar: string = DEFAULT_AVATAR): string {
  const [base = DEFAULT_AVATAR, own] = cleanAvatar(avatar).split('.');
  const seasonal = theme === 'christmas' ? 'santa'
    : theme === 'halloween' ? 'witch'
    : theme === 'valentines' ? 'valentines-headband'
    : theme === 'easter' ? 'easter-bunny-ears'
    : null;
  const hat = own ?? seasonal;
  const m = CHARS[base];
  const fit = hat ? HATS[hat] : undefined;
  let hatImg = '';
  if (hat && fit && m && m.crownX !== undefined && m.crownY !== undefined) {
    const s = MASCOT_W / m.w;
    const width = m.w * fit.w * s;
    const left = (m.crownX + fit.dx) * s - width / 2;
    const bottom = (m.cut + 4 - m.crownY - fit.sink) * s;
    hatImg = `<img class="seat-hat seat-hat-${hat}" src="/art/hat-${hat}.webp" alt="" style="width:${width.toFixed(1)}px;left:${left.toFixed(1)}px;bottom:${bottom.toFixed(1)}px">`;
  }
  return `<span class="seat-mascot" aria-hidden="true"><img src="/art/${base}-body.webp" alt="">${hatImg}</span>`;
}

export function seatList(state: RoomState): string {
  const seats = Object.values(state.players);
  if (seats.length === 0) return '<p class="muted">The first toast hasn’t arrived yet.</p>';
  return `<ul class="seat-list" aria-label="Players" tabindex="0">${seats.map((player) =>
    `<li>${seatMascot(state.theme, player.avatar)}<span><strong>${esc(player.name)}</strong><small>${player.online ? (player.watching ? 'Watching' : 'Ready') : 'Disconnected'}</small></span>${player.online ? '' : `<form ws-send class="kick-form"><input type="hidden" name="t" value="kick"><input type="hidden" name="id" value="${esc(player.id)}"><button type="submit" class="kick" aria-label="Remove ${esc(player.name)}">Remove</button></form>`}</li>`,
  ).join('')}</ul>`;
}

/** The winner of the game that is ending, from the points it added; the board under it is tonight's totals. */
export function winnerLine(state: RoomState): string {
  const starts = state.sessionStartScores ?? {};
  const gained = Object.values(state.players)
    .map((p) => ({ name: p.name, joinedAt: p.joinedAt, points: p.score - (starts[p.id] ?? 0) }))
    .sort((a, b) => b.points - a.points || a.joinedAt - b.joinedAt || a.name.localeCompare(b.name));
  const top = gained[0];
  if (!top || top.points <= 0) return '';
  const tied = gained.filter((p) => p.points === top.points);
  const line = tied.length > 1
    ? `It’s a tie: ${tied.map((p) => esc(p.name)).join(' and ')} at ${fmtPoints(top.points)}!`
    : `${esc(top.name)} wins with ${fmtPoints(top.points)}!`;
  return `<p class="winner" role="status">${line}</p><p class="eyebrow">Tonight’s totals</p>`;
}

/**
 * The catalog-driven lobby board: head count, lineup and every host control the catalog declares.
 * A new game gets its setup form by listing controls in src/games.ts.
 */
export function chalkSetup(state: RoomState, gameId: GameId): string {
  const spec = specOf(gameId);
  const game = activeGameState<Record<string, unknown>>(state) ?? {};
  const n = Object.values(state.players).filter((p) => p.online && !p.watching).length;
  const l = lineup(gameId, n);
  const groups = l.groups.length > 0 ? ` (${l.groups.join(', ')})` : '';
  const controls = spec.host.map((c) => {
    if (c.key === 'pack') {
      const choices = packChoices(gameId);
      const current = String(game.pack ?? choices[0]?.id ?? '');
      return `<label>${esc(c.label)} <select name="pack" onchange="this.form.requestSubmit()">
        ${choices.map((p) => `<option value="${esc(p.id)}"${current === p.id ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}
      </select></label>`;
    }
    if (c.kind === 'choice' && c.key === 'mode') {
      const current = String(game.mode ?? 'classic');
      return `<label>${esc(c.label)} <select name="mode" onchange="this.form.requestSubmit()">
        <option value="classic"${current === 'classic' ? ' selected' : ''}>Classic</option>
        <option value="split"${current === 'split' ? ' selected' : ''}>Split Decision</option>
      </select></label>`;
    }
    if (c.kind === 'number') {
      const min = c.min ?? 1, max = c.max ?? 12;
      const current = Number(game[c.key] ?? game.totalRounds ?? c.default);
      const picks = Array.from({ length: max - min + 1 }, (_, i) => min + i);
      return `<label>${esc(c.label)} <select name="${esc(c.key)}" onchange="this.form.requestSubmit()">
        ${picks.map((r) => `<option value="${r}"${current === r ? ' selected' : ''}>${r}</option>`).join('')}
      </select></label>`;
    }
    if (c.kind === 'toggle') {
      const current = game[c.key] === undefined ? Boolean(c.default) : Boolean(game[c.key]);
      return `<label>${esc(c.label)} <select name="${esc(c.key)}" onchange="this.form.requestSubmit()">
        <option value="1"${current ? ' selected' : ''}>On</option><option value="0"${current ? '' : ' selected'}>Off</option>
      </select></label>`;
    }
    return '';
  }).join('');
  const packText = '';
  return `<div class="chalk-setup" aria-label="Setup for ${esc(spec.title)}">
    <h3>${esc(spec.title)} · ${spec.players.min} to ${spec.players.soft} players, best ${spec.players.ideal[0]} to ${spec.players.ideal[1]}</h3>
    <p class="chalk-lineup${l.mode === 'too-few' || l.mode === 'too-many' ? ' warn' : ''}">${n} here: ${esc(l.note)}${l.mode === 'teams' || l.mode === 'heats' ? esc(groups) : ''}</p>
    <div class="chalk-controls">
      <form ws-send class="chalk-form" aria-label="Set up the game">
        <input type="hidden" name="t" value="configure_game">
        <input type="hidden" name="id" value="${esc(gameId)}">
        ${controls}
      </form>
      ${autoForm(state)}
    </div>
    ${packText}
  </div>`;
}

/** Everyone can see the room each game plays in; the room kit updates the banner from this state. */
export function roomBannerState(state: RoomState): { id: string; title: string } {
  return { id: state.roomId ?? 'bakery', title: state.game ? (CATALOG.find((g) => g.id === state.game)?.title ?? state.game) : (state.roomId && state.roomId !== 'bakery' ? (state.roomId === 'library' ? 'The Library' : 'The Windmill') : 'Toast Town') };
}

/** A phone that chose to watch rather than play. */
export function spectatorStage(state: RoomState, me: Player, title: string, open: string): string {
  return `${open}
    <p class="eyebrow">${esc(title)} · Spectating</p>
    <h2>You are watching</h2>
    <p class="muted">Sit this game out and watch the room play. You can join in whenever you like.</p>
    <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    <form ws-send class="watch-form">
      <input type="hidden" name="t" value="set_watching">
      <input type="hidden" name="on" value="0">
      <button type="submit">Join in</button>
    </form>
  </div>`;
}

export function watchForm(): string {
  return `<form ws-send class="watch-form">
    <input type="hidden" name="t" value="set_watching">
    <input type="hidden" name="on" value="1">
    <button type="submit">Watch this game</button>
  </form>`;
}

/** The end-of-session podium: top three seats, tonight's game log and host controls. */
export function sessionPodium(state: RoomState, role: 'host' | 'player', me?: Player): string {
  const ranked = Object.values(state.players)
    .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt || a.name.localeCompare(b.name));
  const medals = ['🥇', '🥈', '🥉'];
  // Equal scores share a place (1, 1, 3), so nobody is told they lost a tie.
  const places = ranked.map((p) => ranked.findIndex((other) => other.score === p.score) + 1);
  const top = ranked.slice(0, 3).map((p, i) => {
    const place = places[i]!;
    const mark = p.score > 0 ? `<span aria-hidden="true">${medals[place - 1]}</span>` : `<span class="rank">${place}.</span>`;
    return `<li class="podium-place place-${place}">${mark} <strong>${esc(p.name)}</strong>${me?.id === p.id ? ' <span class="you">you</span>' : ''} <span>${fmtPoints(p.score)}</span></li>`;
  }).join('');
  const others = ranked.slice(3).map((p, i) =>
    `<li><span class="rank">${places[i + 3]}.</span> ${esc(p.name)}${me?.id === p.id ? ' <span class="you">you</span>' : ''} <strong>${fmtPoints(p.score)}</strong></li>`,
  ).join('');
  const log = (state.sessionGames ?? []).map((entry, i) => {
    const spec = CATALOG.find((g) => g.id === entry.game);
    const names = entry.winners.map((id) => playerOf(state, id)?.name ?? 'Former player');
    return `<li><span class="rank">${i + 1}.</span> ${esc(spec?.title ?? entry.game)}: ${entry.winners.length ? `${names.map(esc).join(' and ')} won` : 'no winner'}</li>`;
  }).join('');
  const best = ranked[0]?.score ?? 0;
  const leaders = ranked.filter((p) => p.score === best).map((p) => esc(p.name));
  const tonight = leaders.length > 1
    ? `It’s a tie tonight: ${leaders.join(' and ')} on ${fmtPoints(best)}!`
    : `${leaders[0]} takes tonight with ${fmtPoints(best)}!`;
  const winnersLine = best > 0
    ? `<p class="winner" role="status">${tonight}</p>`
    : '<p class="muted">No points on the board yet.</p>';
  const controls = role === 'host'
    ? `<form ws-send><input type="hidden" name="t" value="podium_close"><button type="submit">Back to town</button></form>
       <form ws-send><input type="hidden" name="t" value="reset_session"><button type="submit">Start a new session</button></form>`
    : `<p class="muted">Waiting for the host to head back to town.</p>`;
  return `<p class="eyebrow">Tonight's podium</p>
    <h2>${esc(state.code)} game night</h2>
    ${winnersLine}
    <ol class="leaderboard podium-list">${top || '<li class="muted">Nobody has joined yet.</li>'}</ol>
    ${others ? `<ol class="leaderboard">${others}</ol>` : ''}
    <p class="eyebrow">Games played</p>
    <ol class="leaderboard session-log">${log || '<li class="muted">No games have finished yet.</li>'}</ol>
    <div class="actions podium-actions">${controls}</div>`;
}

export interface GameView {
  /** Inner content of the stage panel, starting with the supplied opening div. */
  host(state: RoomState, open: string): string;
  player(state: RoomState, me: Player, open: string): string;
}
