// The catalog: every game the town can host, with the head counts it is built for, what it does
// with a bigger crowd, the controls the host sets up, and where in the town it plays. Pure data
// plus one pure function, lineup(), so the rules are tested and docs/games.md is generated from it
// (bun run games:doc). The playable rules themselves still live in room-state.ts.

import { GAMES, MAX_PLAYERS, type GameId } from './room-state.ts';

/** What a game does once the room is bigger than it was built for. */
export type Beyond =
  | { kind: 'everyone' }                              // everyone answers at once, no limit but the room's
  | { kind: 'teams'; size: number }                   // balanced teams of about this size play together
  | { kind: 'two-teams' }                             // always exactly two sides, however many people
  | { kind: 'heats'; size: number }                   // heats of up to this many take turns, winners meet in a final
  | { kind: 'spotlight'; size: number }               // this many are in the spotlight each round, the rest are the audience
  | { kind: 'scaled-roles'; per: number };            // one hidden role per this many players

export interface HostControl {
  key: string;
  label: string;
  kind: 'choice' | 'number' | 'toggle';
  options?: readonly string[];
  min?: number;
  max?: number;
  default: string | number | boolean;
}

export interface GameSpec {
  id: GameId;
  title: string;
  /** The building whose circle picks this game, or null until it has one. */
  building: string | null;
  status: 'playable' | 'planned';
  players: {
    /** Fewest players that make a game. */
    min: number;
    /** The range it plays best in. */
    ideal: readonly [number, number];
    /** The most one table of it handles well. Never above 30. */
    soft: number;
  };
  beyond: Beyond;
  host: readonly HostControl[];
  /** In-universe presentation: the room people go into and the object the rules live on. */
  scene: { interior: string; board: string; waiting: string; during: string };
}

const rounds = (def: number, max = 12): HostControl => ({ key: 'rounds', label: 'Rounds', kind: 'number', min: 3, max, default: def });
const pack = (): HostControl => ({ key: 'pack', label: 'Content pack', kind: 'choice', options: ['Team classics', 'Spicy', 'Seasonal', 'Custom'], default: 'Team classics' });
const timer = (def: number, max = 120): HostControl => ({ key: 'timer', label: 'Seconds per round', kind: 'number', min: 10, max, default: def });

export const CATALOG: readonly GameSpec[] = [
  {
    id: 'hot-takes', title: 'Hot Takes', building: 'The Oven', status: 'playable',
    players: { min: 3, ideal: [6, 24], soft: 30 }, beyond: { kind: 'everyone' },
    host: [{ key: 'mode', label: 'Mode', kind: 'choice', options: ['Classic', 'Split Decision'], default: 'Classic' }, rounds(5), pack()],
    scene: { interior: 'the bakery floor, toasts queueing at the counter', board: 'a chalkboard above the oven where the take is chalked up', waiting: 'toasts mill about the counter and sniff the bread', during: 'toasts stand on the bakery floor, shove each other and grab jam and butter from the shelves' },
  },
  {
    id: 'category-clash', title: 'Category Clash', building: 'Town Hall', status: 'planned',
    players: { min: 4, ideal: [6, 24], soft: 30 }, beyond: { kind: 'teams', size: 6 },
    host: [{ key: 'format', label: 'Format', kind: 'choice', options: ['Everyone answers', 'Teams'], default: 'Everyone answers' }, { key: 'wagers', label: 'Wagers', kind: 'toggle', default: true }, rounds(6)],
    scene: { interior: 'the council chamber with a tall painted ledger of categories', board: 'the council ledger, one column per category', waiting: 'toasts take their seats on the council benches', during: 'toasts pace the chamber floor and lean over the rail' },
  },
  {
    id: 'on-the-scale', title: 'On the Scale', building: 'Market Scales', status: 'planned',
    players: { min: 3, ideal: [5, 30], soft: 30 }, beyond: { kind: 'everyone' },
    host: [rounds(6), { key: 'scale', label: 'Scales', kind: 'choice', options: ['Team classics', 'Tech', 'Custom'], default: 'Team classics' }],
    scene: { interior: 'the market, a great brass balance hung from the beams', board: 'the balance itself, with a hidden weight under a cloth', waiting: 'toasts browse the stalls', during: 'toasts hop onto the scale pans and wobble the beam' },
  },
  {
    id: 'trivia', title: 'Trivia', building: 'Library', status: 'playable',
    players: { min: 2, ideal: [4, 30], soft: 30 }, beyond: { kind: 'everyone' },
    host: [{ key: 'rounds', label: 'Questions', kind: 'number', min: 3, max: 12, default: 10 }, { key: 'pack', label: 'Content pack', kind: 'choice', options: ['Team classics'], default: 'Team classics' }],
    scene: { interior: 'the reading room between tall shelves', board: 'a standing book with the question open on its page', waiting: 'toasts browse the shelves and climb the ladders', during: 'toasts sit at reading desks and swing on the ladders' },
  },
  {
    id: 'clue-grid', title: 'Clue Grid', building: 'Post Office', status: 'planned',
    players: { min: 4, ideal: [8, 30], soft: 30 }, beyond: { kind: 'two-teams' },
    host: [{ key: 'grid', label: 'Grid size', kind: 'choice', options: ['4 by 4', '5 by 5'], default: '5 by 5' }, { key: 'sides', label: 'Team split', kind: 'choice', options: ['Balanced', 'Pick teams'], default: 'Balanced' }],
    scene: { interior: 'the sorting room, a wall of pigeonholes', board: 'the pigeonhole wall, one word per hole', waiting: 'toasts sort parcels into two crates', during: 'each team stands at its own counter and hands parcels across' },
  },
  {
    id: 'sketchy', title: 'Sketchy', building: 'Icing Studio', status: 'planned',
    players: { min: 3, ideal: [4, 12], soft: 16 }, beyond: { kind: 'heats', size: 10 },
    host: [rounds(6), timer(60), { key: 'cap', label: 'Drawer turns each', kind: 'number', min: 1, max: 3, default: 1 }],
    scene: { interior: 'the icing studio, a long piping table', board: 'a sugar-paste canvas on an easel', waiting: 'toasts squeeze icing onto biscuits at the table', during: 'the drawer stands at the easel while the others perch on stools and shout' },
  },
  {
    id: 'who-said-it', title: 'Who Said It', building: 'Gossip Café', status: 'planned',
    players: { min: 4, ideal: [6, 20], soft: 24 }, beyond: { kind: 'spotlight', size: 6 },
    host: [{ key: 'facts', label: 'Facts per player', kind: 'number', min: 1, max: 3, default: 1 }, rounds(8, 20), { key: 'anon', label: 'Reveal the author after each', kind: 'toggle', default: true }],
    scene: { interior: 'the café, little tables and a menu chalkboard', board: 'the menu chalkboard, one fact per line', waiting: 'toasts gossip at the tables over steaming cups', during: 'toasts drift between tables and point at each other' },
  },
  {
    id: 'two-truths', title: 'Two Truths and a Lie', building: null, status: 'planned',
    players: { min: 4, ideal: [6, 16], soft: 20 }, beyond: { kind: 'spotlight', size: 4 },
    host: [{ key: 'spots', label: 'Players in the spotlight', kind: 'number', min: 2, max: 8, default: 4 }, timer(45)],
    scene: { interior: 'the café stage corner with a single stool', board: 'three little cards pinned to a string', waiting: 'toasts settle into armchairs', during: 'the speaker sits on the stool; the rest lean in from the armchairs' },
  },
  {
    id: 'top-answers', title: 'Top Answers', building: 'Bandstand', status: 'planned',
    players: { min: 4, ideal: [8, 30], soft: 30 }, beyond: { kind: 'teams', size: 8 },
    host: [rounds(6), { key: 'survey', label: 'Survey time (seconds)', kind: 'number', min: 20, max: 120, default: 45 }, pack()],
    scene: { interior: 'the bandstand, a ring of music stands', board: 'a big survey board with covered answer slots', waiting: 'toasts tune up on the stand', during: 'each team stands on its own side of the bandstand' },
  },
  {
    id: 'bad-answers', title: 'Bad Answers', building: 'Crumb Club', status: 'planned',
    players: { min: 3, ideal: [6, 20], soft: 24 }, beyond: { kind: 'heats', size: 12 },
    host: [rounds(6), timer(60), { key: 'rating', label: 'Content rating', kind: 'choice', options: ['Team safe', 'Spicy'], default: 'Team safe' }],
    scene: { interior: 'the club, a candle-lit back room with velvet booths', board: 'a ticket on a spike, two answers pinned head to head', waiting: 'toasts lounge in the booths', during: 'the two competing toasts step into the spotlight while the rest cheer from the booths' },
  },
  {
    id: 'who-broke-prod', title: 'Who Broke Prod', building: 'Cellar Door', status: 'planned',
    players: { min: 6, ideal: [8, 20], soft: 24 }, beyond: { kind: 'scaled-roles', per: 5 },
    host: [{ key: 'saboteurs', label: 'Saboteurs', kind: 'choice', options: ['Auto', '1', '2', '3'], default: 'Auto' }, { key: 'discussion', label: 'Discussion (seconds)', kind: 'number', min: 60, max: 300, default: 120 }],
    scene: { interior: 'the cellar, barrels and one flickering lamp', board: 'a night ledger of what broke and when', waiting: 'toasts huddle in the dark between barrels', during: 'night falls on the cellar; at day the toasts gather round the lamp to argue' },
  },
  {
    id: 'estimate-it', title: 'Estimate It', building: 'Windmill', status: 'playable',
    players: { min: 2, ideal: [4, 30], soft: 30 }, beyond: { kind: 'everyone' },
    host: [{ key: 'rounds', label: 'Questions', kind: 'number', min: 3, max: 12, default: 6 }, { key: 'pack', label: 'Content pack', kind: 'choice', options: ['Team classics'], default: 'Team classics' }],
    scene: { interior: 'the mill floor, sacks stacked to the rafters', board: 'a hanging scale of sacks that shows the true number', waiting: 'toasts count sacks and lean on the grindstone', during: 'toasts hop between sack stacks while the sails turn overhead' },
  },
  {
    id: 'the-toasties', title: 'The Toasties', building: 'Toastie Hall', status: 'planned',
    players: { min: 4, ideal: [8, 30], soft: 30 }, beyond: { kind: 'everyone' },
    host: [{ key: 'awards', label: 'Awards in the show', kind: 'number', min: 3, max: 12, default: 6 }, { key: 'perPlayer', label: 'Awards each player may write', kind: 'number', min: 1, max: 3, default: 2 }, { key: 'preset', label: 'Preset', kind: 'choice', options: ['Year end', 'Spooky', 'Custom'], default: 'Year end' }],
    scene: { interior: 'the grand hall, a red carpet and a golden trophy', board: 'the programme on the stage curtain', waiting: 'toasts straighten their hats on the carpet', during: 'the audience sits in rows while the winner walks the carpet' },
  },
  {
    id: 'stack-trace', title: 'Name That Stack Trace', building: null, status: 'planned',
    players: { min: 2, ideal: [4, 30], soft: 30 }, beyond: { kind: 'everyone' },
    host: [rounds(8, 20), timer(25)],
    scene: { interior: 'the back of the library, a shelf of torn-out pages', board: 'a torn page pinned to the corkboard', waiting: 'toasts rummage through the old pages', during: 'toasts huddle at the corkboard' },
  },
  {
    id: 'commit-roulette', title: 'Commit Message Roulette', building: null, status: 'planned',
    players: { min: 3, ideal: [6, 20], soft: 24 }, beyond: { kind: 'heats', size: 12 },
    host: [rounds(6), timer(60), { key: 'rating', label: 'Content rating', kind: 'choice', options: ['Team safe', 'Spicy'], default: 'Team safe' }],
    scene: { interior: 'the club ledger room, a roulette wheel of diffs', board: 'a roulette wheel with a ridiculous diff on each slot', waiting: 'toasts place pretend bets at the wheel', during: 'toasts crowd the wheel and spin it by turns' },
  },
  {
    id: 'coding-race', title: 'Coding Race', building: null, status: 'planned',
    players: { min: 2, ideal: [4, 20], soft: 24 }, beyond: { kind: 'heats', size: 12 },
    host: [{ key: 'level', label: 'Difficulty', kind: 'choice', options: ['Warm-up', 'Medium', 'Hard'], default: 'Medium' }, { key: 'language', label: 'Language', kind: 'choice', options: ['JavaScript', 'Python'], default: 'JavaScript' }, timer(300, 900)],
    scene: { interior: 'the windmill loft, a row of desks under the sails', board: 'a task scroll unrolled across the desks', waiting: 'toasts stretch at their desks', during: 'toasts race along a belt of sacks that fills as their tests pass' },
  },
];

export interface Lineup {
  mode: 'too-few' | 'one-table' | 'teams' | 'heats' | 'spotlight' | 'roles' | 'too-many';
  /** Group sizes: teams or heats, or [players in the spotlight, audience], or [crew, saboteurs]. */
  groups: number[];
  note: string;
}

/** Split n into k groups whose sizes differ by at most one, largest first. */
export function balanced(n: number, k: number): number[] {
  const base = Math.floor(n / k), extra = n % k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

export function specOf(id: GameId): GameSpec {
  const spec = CATALOG.find((g) => g.id === id);
  if (!spec) throw new Error(`No catalog entry for ${id}`);
  return spec;
}

/** How a game arranges n players: one table, balanced teams or heats, a spotlight, or hidden roles. */
export function lineup(id: GameId, n: number): Lineup {
  const g = specOf(id);
  const { min, soft } = g.players;
  if (n > MAX_PLAYERS) return { mode: 'too-many', groups: [], note: `A room holds ${MAX_PLAYERS} players.` };
  if (n < min) return { mode: 'too-few', groups: [], note: `${g.title} needs at least ${min} players. ${min - n} more to go.` };
  const b = g.beyond;
  if (b.kind === 'two-teams') {
    return { mode: 'teams', groups: balanced(n, 2), note: n > soft ? 'Two big teams; each picks a clue-giver and a team captain handles the board.' : 'Two teams, one clue-giver each.' };
  }
  if (b.kind === 'scaled-roles') {
    const bad = Math.max(1, Math.round(n / b.per));
    return { mode: 'roles', groups: [n - bad, bad], note: `${bad} hidden saboteur${bad > 1 ? 's' : ''} among ${n}.` };
  }
  if (n <= soft) return { mode: 'one-table', groups: [n], note: `One table of ${n}.` };
  if (b.kind === 'everyone') return { mode: 'one-table', groups: [n], note: `Everyone answers at once, all ${n} of them.` };
  if (b.kind === 'teams') {
    const k = Math.ceil(n / b.size);
    return { mode: 'teams', groups: balanced(n, k), note: `${k} teams of about ${Math.round(n / k)}; a team answers as one.` };
  }
  if (b.kind === 'heats') {
    const k = Math.ceil(n / b.size);
    return { mode: 'heats', groups: balanced(n, k), note: `${k} heats of about ${Math.round(n / k)}; heat winners meet in a final while the rest watch.` };
  }
  const k = b.size;
  return { mode: 'spotlight', groups: [k, n - k], note: `${k} in the spotlight each round, ${n - k} in the audience.` };
}

export const PLAYABLE_CATALOG = CATALOG.filter((g) => g.status === 'playable');
export const allCovered = (): boolean => GAMES.every((id) => CATALOG.some((g) => g.id === id));
