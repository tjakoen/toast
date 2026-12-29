/** Contracts fail loudly: a bad request is an error the caller shows, never a silent no-op. */
export class RoomError extends Error {
  constructor(
    readonly code:
      | 'name-empty' | 'name-taken' | 'room-full' | 'no-such-player' | 'not-in-town'
      | 'not-host' | 'seat-taken' | 'no-election' | 'wrong-phase' | 'no-game' | 'take-empty' | 'bad-vote' | 'author-cannot-vote' | 'late-voter' | 'rate-limited' | 'too-big' | 'stale',
    message: string,
  ) {
    super(message);
  }
}
