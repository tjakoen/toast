// Room identity and data for the arena. Each game's room is a folder in public/rooms with a
// manifest; the server reads the same manifest the browser draws, so stations, platforms and
// item spots cannot drift between the two.

import BAKERY from '../public/rooms/bakery/room.json';
import LIBRARY from '../public/rooms/library/room.json';
import WINDMILL from '../public/rooms/windmill/room.json';
import TOWNHALL from '../public/rooms/townhall/room.json';
import type { Scene, Station } from './scene.ts';
import type { GameId } from './state-types.ts';

export const ROOMS: Record<string, Scene> = {
  bakery: BAKERY as unknown as Scene,
  library: LIBRARY as unknown as Scene,
  windmill: WINDMILL as unknown as Scene,
  townhall: TOWNHALL as unknown as Scene,
};

/** Which room each game plays in, read from the room manifests (each room.json lists its games), so
 * the table cannot drift from the rooms. A game no manifest lists falls back to the bakery. */
export const ROOM_FOR_GAME: Partial<Record<GameId, string>> = Object.fromEntries(
  Object.entries(ROOMS).flatMap(([roomId, scene]) => (scene.games ?? []).map((game) => [game, roomId] as const)),
);

export const ROOM_INFO: Record<string, { title: string; icon: string }> = {
  bakery: { title: 'The Oven', icon: '/art/oven.webp' },
  library: { title: 'The Library', icon: '/art/library.webp' },
  windmill: { title: 'The Windmill', icon: '/art/windmill-body.webp' },
  townhall: { title: 'The Town Hall', icon: '/art/townhall.webp' },
};

export function roomIdForGame(id: GameId): string {
  return ROOM_FOR_GAME[id] ?? 'bakery';
}

export function sceneForRoom(id: string | undefined): Scene {
  return ROOMS[id ?? 'bakery'] ?? ROOMS.bakery!;
}

export function sceneForState(state: { game: GameId | null; roomId?: string }): Scene {
  return sceneForRoom(state.roomId ?? (state.game ? roomIdForGame(state.game) : 'bakery'));
}

export function roomInfoForState(state: { game: GameId | null; roomId?: string; phase?: string }): { id: string; title: string; icon: string } {
  const id = state.roomId ?? (state.game ? roomIdForGame(state.game) : 'bakery');
  if (!state.game) return { id, title: 'Toast Town', icon: '/art/badge.webp' };
  return { id, ...(ROOM_INFO[id] ?? ROOM_INFO.bakery!) };
}

/** The default item spots, also used by tests that exercise the bakery directly. */
export const DEFAULT_ITEM_SPOTS: readonly { id: string; x: number; y: number }[] =
  ROOMS.bakery!.items ?? [
    { id: 'a', x: 170, y: 0 }, { id: 'b', x: 450, y: 118 }, { id: 'c', x: 640, y: 118 },
    { id: 'd', x: 285, y: 84 }, { id: 'e', x: 885, y: 84 },
  ];

export function stationsOf(scene: Scene): readonly Station[] {
  return scene.stations;
}
