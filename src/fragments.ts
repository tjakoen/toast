// HTML fragments the room pushes over the socket. htmx swaps each one by id (hx-swap-oob), so
// the browser never holds game state: it shows whatever the server sent last.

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
