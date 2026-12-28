// The game module registry. Adding a playable game means adding one module here, one view, one
// catalog entry and one room manifest; the engine and the socket no longer grow a branch per game.

import type { GameId, RoomState } from '../state-types.ts';
import type { GameModule } from '../game-module.ts';
import { CATALOG } from '../games.ts';
import { hotTakesModule } from './hot-takes.ts';
import { triviaModule } from './trivia.ts';
import { estimateModule } from './estimate.ts';
import { categoryClashModule } from './category-clash.ts';
import { stackTraceModule } from './stack-trace.ts';

export const MODULES: Record<string, GameModule> = {
  'hot-takes': hotTakesModule as GameModule,
  'category-clash': categoryClashModule as GameModule,
  trivia: triviaModule as GameModule,
  'estimate-it': estimateModule as GameModule,
  'stack-trace': stackTraceModule as GameModule,
};

/** Playable games in catalog order, so the order never depends on where a module is registered.
 * The town only counts votes for these. */
export const PLAYABLE: readonly GameId[] = CATALOG.filter((g) => g.id in MODULES).map((g) => g.id);

export function moduleFor(id: string | null | undefined): GameModule | null {
  if (!id) return null;
  return MODULES[id] ?? null;
}

export function moduleOf(state: RoomState): GameModule | null {
  return moduleFor(state.game);
}
