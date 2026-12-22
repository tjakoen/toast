// Trivia decks come from MILL Markdown packs in content/packs. The TypeScript data is generated
// by bun run packs:build; adding a pack is a Markdown file, not a code change.

import { TRIVIA_PACKS } from './packs.generated.ts';

export interface TriviaQuestion {
  id: string;
  text: string;
  options: readonly [string, string, string, string];
  /** Index into options, 0 to 3. */
  answer: 0 | 1 | 2 | 3;
}

export interface TriviaPack {
  id: string;
  title: string;
  items: readonly TriviaQuestion[];
}

export const TRIVIA_PACK_LIST: readonly TriviaPack[] = TRIVIA_PACKS.map((pack) => ({
  id: pack.id,
  title: pack.title,
  items: pack.items.map((q) => ({
    id: q.id,
    text: q.text,
    options: q.options as unknown as readonly [string, string, string, string],
    answer: q.answer as 0 | 1 | 2 | 3,
  })),
}));

export function triviaPackById(id: string | undefined): TriviaPack {
  return TRIVIA_PACK_LIST.find((p) => p.id === id) ?? TRIVIA_PACK_LIST.find((p) => p.id === 'team-classics') ?? TRIVIA_PACK_LIST[0]!;
}

export function triviaPackByTitle(title: string | undefined): TriviaPack {
  return TRIVIA_PACK_LIST.find((p) => p.title === title) ?? triviaPackById(undefined);
}

export const TRIVIA_QUESTIONS: readonly TriviaQuestion[] = triviaPackById('team-classics').items;
