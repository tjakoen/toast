// Abuse limits, pure so they can be tested: a token bucket, a frame size cap and the numbers that
// bound one room. The Durable Object applies them per socket, the Worker applies them per address.

/** The largest frame a client may send, in bytes. A real message is a few hundred bytes. */
export const MAX_FRAME_BYTES = 4096;
/** Messages per second one socket may sustain, and the burst it may spend at once. */
export const MESSAGE_RATE = 30;
export const MESSAGE_BURST = 60;
/** A seated player cut off twice within this stays off. A network stall needs longer than this to
 * queue a second burst, so it cannot be refused twice; a client stuck flooding is. */
export const FLOOD_AGAIN_MS = 5000;
/** The most sockets one room accepts: every player, a few host screens and a few spectators. */
export const MAX_SOCKETS = 400;
/** Rooms one address may create per window, and how long the window is. */
export const ROOM_CREATE_LIMIT = 10;
export const ROOM_CREATE_WINDOW_MS = 60_000;

export interface Bucket { tokens: number; at: number }

/** Spend one token. Returns the new bucket and whether the message may go on. */
export function take(bucket: Bucket | undefined, now: number, rate = MESSAGE_RATE, burst = MESSAGE_BURST): { bucket: Bucket; ok: boolean } {
  const b = bucket ?? { tokens: burst, at: now };
  const tokens = Math.min(burst, b.tokens + Math.max(0, now - b.at) / 1000 * rate);
  if (tokens < 1) return { bucket: { tokens, at: now }, ok: false };
  return { bucket: { tokens: tokens - 1, at: now }, ok: true };
}

/** The close code for a socket that emptied its bucket. A phone's queued steps arrive all at once
 * after a network stall, so a player's first cut is 1013, which htmx retries. 1008 it does not.
 * A hostile client ignores both, so the bucket stays the limit. */
export function floodCloseCode(seated: boolean, lastCut: number | undefined, now: number): 1013 | 1008 {
  return seated && (lastCut === undefined || now - lastCut >= FLOOD_AGAIN_MS) ? 1013 : 1008;
}

export function frameBytes(raw: string | ArrayBuffer): number {
  return typeof raw === 'string' ? new TextEncoder().encode(raw).byteLength : raw.byteLength;
}

/** A fixed-window counter per key, kept in memory. One Worker isolate keeps its own, so this slows a
 * script down without being a hard global cap; the Cloudflare rate limiting binding is the hard one. */
export function windowLimiter(limit: number, windowMs: number) {
  const seen = new Map<string, { n: number; start: number }>();
  return (key: string, now: number): boolean => {
    if (seen.size > 5000) for (const [k, v] of seen) if (now - v.start > windowMs) seen.delete(k);
    const e = seen.get(key);
    if (!e || now - e.start >= windowMs) { seen.set(key, { n: 1, start: now }); return true; }
    e.n += 1;
    return e.n <= limit;
  };
}

/** A random source for room codes, backed by the platform's secure generator. */
export function secureRandom(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0]! / 4294967296;
}
