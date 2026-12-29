import type { GameId, HostActor, Phase, RoomState } from './state-types.ts';

export interface AdvanceExpect {
  phase: Phase;
  round: number;
  serial?: number;
}

export interface RoundExpect {
  round: number;
  serial?: number;
}

export interface GameOptions {
  rounds?: number;
  mode?: 'classic' | 'split';
  pack?: string;
  wagers?: boolean;
  gameCount?: number;
}

export interface ConfigureOptions {
  rounds?: number;
  mode?: 'classic' | 'split';
  pack?: string;
  wagers?: boolean;
}

/** What a player sends from their phone. Modules validate the fields their game needs. */
export interface PlayerAction {
  action: string;
  round?: number;
  serial?: number;
  choice?: string | number;
  value?: string | number;
  text?: string;
}

/**
 * The contract every playable game implements. One module owns its state, rules, scoring and
 * player actions; the engine owns phases, timers, host election, seats and the town.
 */
export interface GameModule<G = unknown> {
  id: GameId;
  /** Fewest online players needed to start. */
  minPlayers: number;
  /** Round bounds and the default count. */
  roundRange: { min: number; max: number };
  defaultRounds: number;
  /** Content pack ids this game can load. */
  packs: readonly string[];
  /** Read and write the game's own slice of state. */
  get(state: RoomState): G | null;
  set(state: RoomState, game: G): RoomState;
  /** Host starts from town. */
  start(state: RoomState, actor: HostActor, options: GameOptions): RoomState;
  /** The town vote picks this game; no host actor is involved. */
  launch(state: RoomState, options: GameOptions): RoomState;
  /** Host updates the lobby setup. */
  configure(state: RoomState, actor: HostActor, options: ConfigureOptions): RoomState;
  /** Host moves the phase on. */
  advance(state: RoomState, actor: HostActor, expect: AdvanceExpect | undefined, now: number | undefined): RoomState;
  /** The engine's own phase transition, used by timers and auto-reveal. */
  step(state: RoomState, now: number | undefined): RoomState;
  /** A phone action, dispatched by action name. */
  act?(state: RoomState, id: string, action: PlayerAction, now: number | undefined): RoomState;
  /** Whether every online eligible player has answered the current answer phase. */
  allAnswered?(state: RoomState): boolean;
  /** Whether this player still has something to send; their phone quietens the arena meanwhile. */
  owes?(state: RoomState, id: string): boolean;
  /** Host skips a phase or player in a way the plain advance does not cover. */
  skip?(state: RoomState, actor: HostActor, expect: AdvanceExpect | undefined, now: number | undefined): RoomState;
}
