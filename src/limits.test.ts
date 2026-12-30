import { describe, expect, test } from 'bun:test';
import { MAX_FRAME_BYTES, MESSAGE_BURST, frameBytes, secureRandom, take, windowLimiter, FLOOD_AGAIN_MS, floodCloseCode } from './limits.ts';

describe('the token bucket', () => {
  test('lets a burst through and then refuses', () => {
    let b; let ok = 0;
    for (let i = 0; i < 200; i++) { const r = take(b, 1000); b = r.bucket; if (r.ok) ok++; }
    expect(ok).toBe(MESSAGE_BURST);
  });
  test('refills with time', () => {
    let b; for (let i = 0; i < 200; i++) b = take(b, 1000).bucket;
    expect(take(b, 1000).ok).toBe(false);
    expect(take(b, 2000).ok).toBe(true);
  });
  test('a steady 20 messages a second is never refused', () => {
    let b; let refused = 0;
    for (let i = 0; i < 1000; i++) { const r = take(b, i * 50); b = r.bucket; if (!r.ok) refused++; }
    expect(refused).toBe(0);
  });
  // The playtest's spammer sends 100 steps a second. A phone walking and punching sends far fewer.
  test('a 100 a second spammer is cut off within a second, a busy phone never is', () => {
    let b; let refusedAt = -1;
    for (let at = 0; at < 5000 && refusedAt < 0; at += 10) { const r = take(b, at); b = r.bucket; if (!r.ok) refusedAt = at; }
    expect(refusedAt).toBeGreaterThan(0);
    expect(refusedAt).toBeLessThan(1000);
    let phone; let refused = 0;
    for (let i = 0; i < 2000; i++) { const r = take(phone, i * 45); phone = r.bucket; if (!r.ok) refused++; }
    expect(refused).toBe(0);
  });
});
test('a player gets one retry, a second cut soon after and a stranger get none', () => {
  expect(floodCloseCode(true, undefined, 1000)).toBe(1013);
  expect(floodCloseCode(true, 1000, 1000 + FLOOD_AGAIN_MS)).toBe(1013);
  expect(floodCloseCode(true, 1000, 999 + FLOOD_AGAIN_MS)).toBe(1008);
  expect(floodCloseCode(false, undefined, 1000)).toBe(1008);
});
test('frames over the cap are measured in bytes', () => {
  expect(frameBytes('x'.repeat(MAX_FRAME_BYTES))).toBe(MAX_FRAME_BYTES);
  expect(frameBytes('é'.repeat(MAX_FRAME_BYTES))).toBe(MAX_FRAME_BYTES * 2);
  expect(frameBytes(new ArrayBuffer(10))).toBe(10);
});
test('the window limiter refuses the eleventh and forgets after the window', () => {
  const allow = windowLimiter(10, 1000);
  for (let i = 0; i < 10; i++) expect(allow('a', 0)).toBe(true);
  expect(allow('a', 5)).toBe(false);
  expect(allow('b', 5)).toBe(true);
  expect(allow('a', 1500)).toBe(true);
});
test('secure random stays in [0, 1)', () => {
  for (let i = 0; i < 1000; i++) { const n = secureRandom(); expect(n >= 0 && n < 1).toBe(true); }
});
