// HTML fragments the room pushes over the socket. htmx swaps each one by id (hx-swap-oob), so
// the browser never holds game state: it shows whatever the server sent last.
//
// Game-specific boards and phone panels live in src/views/*; this file owns the shared town,
// roster, arena state, lobby shell and podium shell.

import { arenaOpen, bodyOf, stunned } from './arena.ts';
import { CATALOG, PLAYABLE_CATALOG, specOf } from './games.ts';
import { createRenderer } from './render.ts';
import { roomInfoForState, sceneForState } from './rooms.ts';
import { RINGS, THEMES, THEME_LABELS, type Player, type RoomState } from './state-types.ts';
import { phaseSeconds, playerOf } from './helpers.ts';
import { PLAYABLE, electionTally, leader, tally } from './room-state.ts';
import { VIEWS } from './views/index.ts';
import { moduleOf } from './modules/index.ts';
import {
  advanceForm, autoForm, chalkSetup, esc, fmtPoints, seatList, seatMascot, sessionPodium, winnerLine,
} from './views/shared.ts';

export { esc, fmtPoints, chalkSetup };

export function playerList(state: RoomState): string {
  const items = Object.values(state.players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => `<li class="player" data-avatar="${esc(p.avatar)}">${esc(p.name)}${p.id === state.hostId ? ' <span class="host">host</span>' : ''}</li>`)
    .join('');
  return `<ul id="players" hx-swap-oob="true" aria-label="Players in the room">${items}</ul>`;
}

export function leaderBanner(state: RoomState): string {
  const lead = leader(state, PLAYABLE);
  if (!lead) return '<div id="leader" hx-swap-oob="true" class="ribbon" hidden></div>';
  const ring = RINGS.find((r) => r.game === lead.game)!;
  // A building that hosts two games is named by the game, or the ribbon would not say which one leads.
  const shared = RINGS.filter((r) => r.building === ring.building).length > 1;
  const name = shared ? PLAYABLE_CATALOG.find((g) => g.id === lead.game)!.title : ring.building;
  return `<div id="leader" hx-swap-oob="true" class="ribbon" role="status">${esc(name)} is leading, ${lead.count} of ${lead.total}</div>`;
}

export function townUpdate(state: RoomState): string {
  return playerList(state) + leaderBanner(state);
}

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

export async function roomUpdate(state: RoomState): Promise<string> {
  return townUpdate(state) + CLEAR_ERROR + (await counterUpdate(state));
}

export const INTEREST = { townRadius: 720, townMax: 30, arenaReach: 520, arenaMax: 24 } as const;

function chosen(people: Player[], me: Player | undefined, near: (p: Player) => number, within: number, max: number): Player[] {
  if (!me) return people.slice(0, max);
  const close = people.filter((p) => p.id !== me.id && near(p) <= within).sort((a, b) => near(a) - near(b)).slice(0, max - 1);
  return [me, ...close].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
}

/** The side-view arena under a game, driven by the active room's manifest. */
export function arenaState(state: RoomState, pid: string | null, now: number): string {
  if (!arenaOpen(state)) return '<div id="arena-state" hx-swap-oob="true" hidden data-on="0"></div>';
  const scene = sceneForState(state);
  const roomId = roomInfoForState(state).id;
  const online = Object.values(state.players).filter((p) => p.online);
  const me = pid ? state.players[pid] : undefined;
  const seen = pid ? chosen(online, me, (p) => Math.abs(bodyOf(p).x - bodyOf(me!).x), INTEREST.arenaReach, INTEREST.arenaMax) : online;
  const people = seen.map((p) => {
    const b = bodyOf(p);
    return `<i data-id="${esc(p.id)}" data-n="${esc(p.name)}" data-a="${esc(p.avatar)}" data-x="${Math.round(b.x)}" data-y="${Math.round(b.y)}" data-f="${b.f}"`
      + ` data-st="${stunned(b, now) ? 1 : 0}" data-pt="${b.punchAt}" data-it="${b.item ?? ''}" data-h="${b.hits}"${p.emote ? ` data-e="${p.emote.kind}" data-et="${p.emote.at}"` : ''}></i>`;
  }).join('');
  const spots = (scene.items ?? []).map((s) => `<b data-s="${s.id}" data-x="${s.x}" data-y="${s.y}" data-on="${(state.arenaSpots?.[s.id] ?? 0) <= now ? 1 : 0}"></b>`).join('');
  const stations = scene.stations.map((t) => `<u data-t="${esc(t.id)}" data-x="${t.x}" data-at="${state.stations?.[t.id] ?? 0}"></u>`).join('');
  return `<div id="arena-state" hx-swap-oob="true" hidden data-on="1" data-room="${esc(roomId)}" data-room-theme="${state.theme}" data-you="${esc(pid ?? '')}" data-now="${now}" data-total="${online.length}">${people}${spots}${stations}</div>`;
}

export function townState(state: RoomState, pid: string | null, now: number): string {
  const town = state.phase === 'town';
  const lead = town ? leader(state, PLAYABLE) : null;
  const info = roomInfoForState(state);
  const head = `id="town-state" hx-swap-oob="true" hidden data-phase="${state.phase}" data-theme="${state.theme}" data-room="${esc(state.code)}" data-room-id="${esc(info.id)}" data-room-title="${esc(info.title)}" data-room-icon="${esc(info.icon)}" data-you="${esc(pid ?? '')}" data-now="${now}" data-ends="${state.townEndsAt ?? ''}" data-game="${state.game ?? ''}" data-podium="${state.podiumOpen ? 1 : 0}" data-lead="${lead?.game ?? ''}" data-lead-count="${lead?.count ?? 0}" data-total="${lead?.total ?? Object.values(state.players).filter((p) => p.online).length}"`;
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

function phaseTotal(state: RoomState): number | '' {
  if (!state.phaseEndsAt) return '';
  return phaseSeconds(state) ?? '';
}

function stageOpen(state: RoomState): string {
  const info = roomInfoForState(state);
  return `<div id="stage" hx-swap-oob="true" class="stage" data-room-theme="${state.theme}" data-room-id="${esc(info.id)}" data-game="${state.game ?? ''}" data-phase-ends="${state.phaseEndsAt ?? ''}" data-phase-total="${phaseTotal(state)}">`;
}

function startButtons(state: RoomState): { buttons: string; notes: string } {
  const online = Object.values(state.players).filter((p) => p.online && !p.watching).length;
  const buttons: string[] = [];
  const notes: string[] = [];
  for (const spec of PLAYABLE_CATALOG) {
    const ready = online >= spec.players.min;
    if (!ready) notes.push(`<p class="muted">${esc(spec.title)} needs at least ${spec.players.min} toasts in town to start.${online < spec.players.min ? ' ' + (spec.players.min - online) + ' more to go.' : ''}</p>`);
    const mode = spec.host.find((c) => c.key === 'mode');
    if (mode && mode.kind === 'choice' && mode.options) {
      for (const option of mode.options) {
        const value = option === 'Split Decision' ? 'split' : 'classic';
        const label = option === 'Split Decision' ? 'Start Split Decision' : `Start ${spec.title}`;
        buttons.push(`<form ws-send><input type="hidden" name="t" value="start_game"><input type="hidden" name="id" value="${esc(spec.id)}"><input type="hidden" name="game" value="${state.gameCount}">${value !== 'classic' ? `<input type="hidden" name="mode" value="${value}">` : ''}<button type="submit"${ready ? '' : ' disabled'}>${esc(label)}</button></form>`);
      }
    } else {
      buttons.push(`<form ws-send><input type="hidden" name="t" value="start_game"><input type="hidden" name="id" value="${esc(spec.id)}"><input type="hidden" name="game" value="${state.gameCount}"><button type="submit"${ready ? '' : ' disabled'}>Start ${esc(spec.title)}</button></form>`);
    }
  }
  return { buttons: buttons.join(''), notes: notes.join('') };
}

export function hostStage(state: RoomState): string {
  const open = stageOpen(state);
  if (state.podiumOpen) return `${open}${sessionPodium(state, 'host')}</div>`;
  const view = state.game ? VIEWS[state.game] : undefined;
  if (view && state.game) {
    const html = view.host(state, open);
    const watching = Object.values(state.players).filter((p) => p.online && p.watching).length;
    return watching ? html.replace(/<\/div>$/, `<p class="status audience">${watching} watching</p></div>`) : html;
  }
  const online = Object.values(state.players).filter((p) => p.online && !p.watching).length;
  const titles = PLAYABLE_CATALOG.map((g) => g.title);
  const gameText = `${titles.slice(0, -1).join(', ')} or ${titles[titles.length - 1]}`;
  const vote = state.townEndsAt === null
    ? `<form ws-send class="vote-open"><input type="hidden" name="t" value="town_open"><label>Vote length <select name="seconds"><option value="15">15 seconds</option><option value="30">30 seconds</option><option value="45" selected>45 seconds</option><option value="90">90 seconds</option></select></label><button type="submit" class="primary"${online === 0 ? ' disabled' : ''}>Start the vote</button></form>`
    : `<form ws-send class="vote-open"><input type="hidden" name="t" value="town_skip"><button type="submit" class="primary">Start the winning game now</button></form>`;
  const { buttons, notes } = startButtons(state);
  const podium = state.sessionGames?.length
    ? `<form ws-send class="podium-open"><input type="hidden" name="t" value="podium_open"><button type="submit">Show the podium (${state.sessionGames.length} game${state.sessionGames.length === 1 ? '' : 's'})</button></form>`
    : '';
  const watching = Object.values(state.players).filter((p) => p.online && p.watching).length;
  return `${open}
    <p class="eyebrow">Host controls</p>
    <h2>${state.townEndsAt === null ? 'Walk the town, then start the vote' : 'The vote is open'}</h2>
    <p class="muted">${online === 0 ? 'Nobody is in town yet. Share the room code.' : `${online} in town. Stand in a glowing circle to vote.${watching ? ` ${watching} watching.` : ''}`}</p>
    ${vote}
    ${podium}
    <details id="host-more" class="host-more">
    <summary>Pick a game and settings</summary>
    <p class="muted">The vote covers ${esc(gameText)}. Sharing on a call? Share this tab with its audio on.</p>
    ${seatList(state)}
    <form ws-send class="theme-form">
      <input type="hidden" name="t" value="set_theme">
      <label>Room theme <select name="theme" onchange="this.form.requestSubmit()">
        ${THEMES.map((t) => `<option value="${t}"${state.theme === t ? ' selected' : ''}>${esc(THEME_LABELS[t])}</option>`).join('')}
      </select></label>
      <button type="submit">Apply theme</button>
    </form>
    <p class="eyebrow">Or pick for the room</p>
    ${notes}
    <div class="actions">
      ${buttons}
    </div>
    </details>
  </div>`;
}

export function playerStage(state: RoomState, pid: string | null): string {
  const me = pid ? playerOf(state, pid) : undefined;
  const info = roomInfoForState(state);
  const base = `<div id="stage" hx-swap-oob="true" class="stage" data-room-theme="${state.theme}" data-room-id="${esc(info.id)}" data-game="${state.game ?? ''}" data-phase-ends="${state.phaseEndsAt ?? ''}" data-phase-total="${phaseTotal(state)}"${me ? ' data-joined="true"' : ''}>`;
  // A phone that still owes an answer says so, and the page folds its movement pad away.
  const owed = !!me && !me.watching && !state.podiumOpen && (moduleOf(state)?.owes?.(state, me.id) ?? false);
  const open = owed ? base.replace('class="stage"', 'class="stage" data-owes') : base;
  if (!pid || !me) {
    return `${open}<p class="muted">Join the room with your name to play.</p></div>`;
  }
  if (state.podiumOpen) return `${open}${sessionPodium(state, 'player', me)}</div>`;
  if (state.game) {
    const view = VIEWS[state.game];
    if (view) return view.player(state, me, open);
  }
  return `${open}
    <div class="ready-seat">${seatMascot(state.theme, me.avatar)}<div><p class="eyebrow">You are in as ${esc(me.name)}</p><h2>You’re at the table</h2></div></div>
    <p class="muted">Waiting for the host to start the next game.</p>
    <p class="your-score">Your score: <strong>${fmtPoints(me.score)}</strong></p>
    ${me.score > 0 ? `<ol class="leaderboard">${Object.values(state.players).sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt).map((p, i) => `<li class="${p.id === me.id ? 'you' : ''}"><span class="rank">${i + 1}.</span> ${esc(p.name)}${p.id === me.id ? ' <span class="you">you</span>' : ''} <strong>${fmtPoints(p.score)}</strong></li>`).join('')}</ol>` : ''}
  </div>`;
}

export function hostUpdate(state: RoomState, now = Date.now()): string {
  return hostStage(state) + townState(state, null, now) + arenaState(state, null, now) + CLEAR_ERROR;
}

export function playerUpdate(state: RoomState, pid: string | null, now = Date.now()): string {
  return playerStage(state, pid) + townState(state, pid, now) + arenaState(state, pid, now) + CLEAR_ERROR;
}

export async function viewFor(state: RoomState, surface: string, pid: string | null, now = Date.now()): Promise<string> {
  if (surface === 'host') return hostUpdate(state, now);
  if (surface === 'play') return playerUpdate(state, pid, now);
  return roomUpdate(state);
}

export function hostAwayUpdate(away: boolean): string {
  return `<div id="host-away" hx-swap-oob="true" role="status"${away ? '' : ' hidden'}>The host screen is offline. The game carries on when it comes back.</div>`;
}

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

export function hostPromoUpdate(code: string, key: string): string {
  return `<div id="host-promo" hx-swap-oob="true" role="dialog" aria-modal="true" aria-label="You are the new host" class="tm" data-code="${esc(code)}" data-key="${esc(key)}"><div class="tm-card"><h2>You are the new host</h2><p>Open the host screen on this device to run the room.</p><div class="tm-actions"><button type="button" class="tm-primary">Open the host screen</button><button type="button" class="tm-secondary" data-dismiss>Not now</button></div></div></div>`;
}

export function errorUpdate(text: string): string {
  return `<div id="toast-error" hx-swap-oob="innerHTML" role="alert">${esc(text)}</div>`;
}
