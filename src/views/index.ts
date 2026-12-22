// The game view registry. A view renders the host board and phone panel for its own game; the
// page shell, town, roster and shared state fragments live in fragments.ts.

import type { Player, RoomState } from '../room-state.ts';
import { hotTakesView } from './hot-takes.ts';
import { triviaView } from './trivia.ts';
import { estimateView } from './estimate.ts';
import { categoryClashView } from './category-clash.ts';
import { stackTraceView } from './stack-trace.ts';

export interface GameView {
  /** Inner content of the stage panel, starting with the supplied opening div. */
  host(state: RoomState, open: string): string;
  player(state: RoomState, me: Player, open: string): string;
}

export const VIEWS: Record<string, GameView> = {
  'hot-takes': hotTakesView,
  'category-clash': categoryClashView,
  trivia: triviaView,
  'estimate-it': estimateView,
  'stack-trace': stackTraceView,
};
