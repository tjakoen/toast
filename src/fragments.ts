// HTML fragments the room pushes over the socket. htmx swaps each one by id (hx-swap-oob), so
// the browser never holds game state: it shows whatever the server sent last.

import { createRenderer } from './render.ts';
import { RINGS, leader, type RoomState } from './room-state.ts';

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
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
  const name = last ? (state.players[last.playerId]?.name ?? 'someone who left') : null;
  return renderer.render('t-counter', {
    count: state.counter,
    by: name === null ? 'Nobody has bumped it yet' : `Last bumped by ${name}`,
  });
}

const CLEAR_ERROR = '<div id="toast-error" hx-swap-oob="true" role="alert"></div>';

/** Everything a phone shows: the town fragments, a cleared error line and the counter, all out of band. */
export async function roomUpdate(state: RoomState): Promise<string> {
  return townUpdate(state) + CLEAR_ERROR + (await counterUpdate(state));
}
