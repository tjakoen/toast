// The list of content packs a host can pick for each playable game. The actual questions come
// from MILL Markdown in content/packs; this only exposes their ids and titles to the UI.

import type { GameId } from './state-types.ts';
import { HOT_TAKES_PACK_LIST } from './hot-takes.ts';
import { TRIVIA_PACK_LIST } from './trivia.ts';
import { ESTIMATE_PACK_LIST } from './estimate.ts';
import { CATEGORY_CLASH_PACK_LIST } from './category-clash.ts';
import { STACK_TRACE_PACK_LIST } from './stack-trace.ts';

export function packChoices(game: GameId | string): readonly { id: string; title: string }[] {
  if (game === 'hot-takes') return HOT_TAKES_PACK_LIST.map((p) => ({ id: p.id, title: p.title }));
  if (game === 'trivia') return TRIVIA_PACK_LIST.map((p) => ({ id: p.id, title: p.title }));
  if (game === 'estimate-it') return ESTIMATE_PACK_LIST.map((p) => ({ id: p.id, title: p.title }));
  if (game === 'category-clash') return CATEGORY_CLASH_PACK_LIST.map((p) => ({ id: p.id, title: p.title }));
  if (game === 'stack-trace') return STACK_TRACE_PACK_LIST.map((p) => ({ id: p.id, title: p.title }));
  return [];
}

export function packTitle(game: GameId | string, id: string | undefined): string {
  return packChoices(game).find((p) => p.id === id)?.title ?? 'Team classics';
}
