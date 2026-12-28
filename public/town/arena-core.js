// Constants and the arena's shared handles: the mount, the role, the room, the toasts and your own toast.

import { S } from './arena-state.js';

export const W = 1000;
export const SPEED = 330, GRAVITY = 1900, JUMP = 760, MAXY = 300, SEND_MS = 90;
export const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const LABEL = { bell: 'ring the bell', oven: 'stoke the oven' };
S.STATIONS = [];
export const itemUrl = (it) => `/rooms/${S.ROOM_ID}/${it}.webp`;
export const EMOJI = { wave: '👋', hop: '🦘', cheer: '🎉' };
export const EMOTES = ['wave', 'cheer', 'hop'];
export const role = document.getElementById('arena')?.dataset.role;
export const mount = document.getElementById('arena');

// The room: one scene (backdrop, wall, board, furniture, toasts) built from /rooms/<id>/room.json.
// The room id comes from the server's fragment now, so Trivia loads the library and Estimate It
// the windmill without a query string or a page reload. Until it arrives there is nothing to stand on.
S.ROOM_ID = new URLSearchParams(location.search).get('room') || 'bakery';
S.R = null;
S.sc = null;
S.chip = null;
S.plats = [];
S.pending = null;
S.roomLoad = 0;
export const stationEl = {};
S.stationAt = {};
export const spotEls = new Map();
export const people = new Map();
S.state = null;
S.toastFn = null;
S.toastForFn = null;
S.stateTheme = 'oven';
S.on = false;
S.closeBoardFull = null;
export const me = { x: 500, y: 0, vy: 0, f: 1, keys: new Set(), sentX: -1, sentY: -1, sentF: 0, lastSent: 0, seen: false, item: '', stun: false, stunUntil: 0, punchAt: 0 };
