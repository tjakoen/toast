// Pure, seeded content order. A room has one seed; every deck is walked in the order that seed gives
// it, and what the room has seen is remembered across games, so nothing repeats while the deck still
// has something new. A leaf: it knows ids and nothing about games.

export interface DeckState {
  /** Set when the room is made. */
  deckSeed?: number;
  /** Per deck, the ids this room has already been shown, oldest first. */
  usedContent?: Record<string, string[]>;
}

/** FNV-1a over a string. */
export function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** The same seed and key always give the same order. */
export function shuffled<T>(items: readonly T[], seed: number, key: string): T[] {
  let a = hashText(`${seed}:${key}`);
  const next = (): number => { // mulberry32
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Take the next `count` ids of a deck: unseen ones first in shuffled order, then the longest unseen. */
export function drawIds<S extends DeckState>(
  state: S, key: string, ids: readonly string[], count: number,
): { state: S; ids: string[] } {
  const used = (state.usedContent?.[key] ?? []).filter((id) => ids.includes(id));
  const fresh = shuffled(ids, state.deckSeed ?? 0, key).filter((id) => !used.includes(id));
  const picked = [...fresh, ...used].slice(0, count);
  const seen = [...used.filter((id) => !picked.includes(id)), ...picked];
  return { state: { ...state, usedContent: { ...state.usedContent, [key]: seen } }, ids: picked };
}

/** A question with its options in this room's order, and the answer index moved with them. */
export function shuffleOptions<Q extends { id: string; options: readonly string[]; answer: number }>(
  question: Q, seed: number,
): Q {
  const order = shuffled(question.options.map((_, i) => i), seed, `options:${question.id}`);
  return { ...question, options: order.map((i) => question.options[i]!), answer: order.indexOf(question.answer) };
}
