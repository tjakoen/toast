// Hot Takes takes come from MILL Markdown packs in content/packs. Seasonal takes stay with the
// room theme so a Christmas or Halloween room always deals its own deck.

import { HOT_TAKES_PACKS } from './packs.generated.ts';

export interface HotTakesItem { id: string; text: string }
export interface HotTakesPack { id: string; title: string; items: readonly HotTakesItem[] }

export const HOT_TAKES_PACK_LIST: readonly HotTakesPack[] = HOT_TAKES_PACKS;

export function hotTakesPackById(id: string | undefined): HotTakesPack {
  return HOT_TAKES_PACK_LIST.find((p) => p.id === id) ?? HOT_TAKES_PACK_LIST.find((p) => p.id === 'classic') ?? HOT_TAKES_PACK_LIST[0]!;
}

export function hotTakesPackByTitle(title: string | undefined): HotTakesPack {
  return HOT_TAKES_PACK_LIST.find((p) => p.title === title) ?? hotTakesPackById(undefined);
}

export const HOT_TAKES: readonly string[] = hotTakesPackById('classic').items.map((i) => i.text);

export const CHRISTMAS_TAKES: readonly string[] = [
  'The best holiday meal is made entirely of side dishes.',
  'A team holiday party should end before dessert.',
  'Homemade gifts are better than anything on a wish list.',
  'The week between Christmas and New Year should have no meetings.',
  'Holiday decorations should stay up until the end of January.',
  'Secret Santa is better when nobody knows who brought what.',
  'The tree should be real, even if it sheds everywhere.',
  'New Year resolutions are worth making even when they fail.',
  'A white Christmas is better on a postcard than in the commute.',
  'Mulled everything is better than coffee in December.',
  'The best holiday song is the one you never hear in a shop.',
  'January should start on the second Monday.',
];

export const HALLOWEEN_TAKES: readonly string[] = [
  'Homemade costumes are always better than store-bought costumes.',
  'The best haunted house is funny before it gets scary.',
  'Chocolate beats every other kind of Halloween candy.',
  'A pumpkin is better painted than carved.',
  'A costume party should have a theme everyone can ignore.',
  'The best Halloween decorations are the ones a neighbour hates.',
  'A good ghost story should end before the fire goes out.',
  'Matching group costumes work best when one person gave up.',
  'Candy corn is only bad when you eat it alone.',
  'The best part of a costume is the mask you can take off.',
  'Pumpkin spice is a season, not a personality.',
  'The scariest thing about Halloween is the inbox the next morning.',
];
