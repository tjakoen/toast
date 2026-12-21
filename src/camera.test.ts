import { describe, expect, test } from 'bun:test';
import { createRequire } from 'node:module';

// The camera maths is a plain browser script (public/town/camera.js) that also exports for tests.
const cam = createRequire(import.meta.url)('../public/town/camera.js') as {
  fitZoom(aw: number, ah: number, w: number, h: number, margin?: number): number;
  followZoom(v: { w: number; h: number }): number;
  frame(o: { view: { l: number; t: number; w: number; h: number }; inset?: { t?: number; b?: number; r?: number }; rect: { L: number; T: number; R: number; B: number }; z: number; lo: number; hi: number; free?: boolean; margin?: number; kz?: number; kp?: number }): { z: number; dx: number; dy: number };
  follow(o: { view: { l: number; t: number; w: number; h: number }; point: { x: number; y: number }; anchorY?: number; k: number }): { dx: number; dy: number };
  letterbox(vw: number, vh: number, sw: number, sh: number): { s: number; tx: number; ty: number };
  slide(vw: number, span: number, scale: number, center: number): number;
};

const view = { l: 0, t: 0, w: 1280, h: 720 };

describe('camera maths', () => {
  test('fitZoom picks the tighter axis and honours a margin', () => {
    expect(cam.fitZoom(1000, 500, 500, 500)).toBe(1);
    expect(cam.fitZoom(1000, 500, 250, 250, 0.5)).toBe(1);
  });

  test('a phone follows closer than a tablet does, within its limits', () => {
    expect(cam.followZoom({ w: 390, h: 844 })).toBeCloseTo(1.3);
    expect(cam.followZoom({ w: 100, h: 100 })).toBe(1.05);
    expect(cam.followZoom({ w: 4000, h: 4000 })).toBe(2.4);
  });

  test('framing a small crowd zooms in to the cap and a large one zooms out to the floor', () => {
    const small = cam.frame({ view, rect: { L: 600, T: 300, R: 680, B: 400 }, z: 1, lo: 0.4, hi: 1.5 });
    expect(small.z).toBeGreaterThan(1);
    expect(small.z).toBeLessThanOrEqual(1.5);
    const wide = cam.frame({ view, rect: { L: -3000, T: -2000, R: 4000, B: 3000 }, z: 1, lo: 0.4, hi: 1.5 });
    expect(wide.z).toBeLessThan(1);
    expect(wide.z).toBeGreaterThanOrEqual(0.4);
  });

  test('the map is not clamped, so it can show the whole town', () => {
    const m = cam.frame({ view, rect: { L: -5000, T: -5000, R: 5000, B: 5000 }, z: 1, lo: 0.4, hi: 1.5, free: true, margin: 0.97 });
    expect(m.z).toBeLessThan(1);
    expect(m.z).toBeLessThan(0.4 + 1);
  });

  test('framing keeps clear of a panel on the right by centring in what is left', () => {
    const free = cam.frame({ view, rect: { L: 0, T: 0, R: 100, B: 100 }, z: 1, lo: 0.4, hi: 1.5, kp: 1 });
    const side = cam.frame({ view, inset: { r: 300 }, rect: { L: 0, T: 0, R: 100, B: 100 }, z: 1, lo: 0.4, hi: 1.5, kp: 1 });
    expect(free.dx - side.dx).toBeCloseTo(150, 5);
  });
  test('framing shifts toward the centre of the rect, keeping clear of the top inset', () => {
    const m = cam.frame({ view, inset: { t: 100 }, rect: { L: 0, T: 0, R: 100, B: 100 }, z: 1, lo: 0.4, hi: 1.5 });
    expect(m.dx).toBeGreaterThan(0);
    expect(m.dy).toBeGreaterThan(0);
  });

  test('it matches the formulas the town used before they moved here', () => {
    const rect = { L: 200, T: 150, R: 520, B: 410 }, z = 0.8, inT = 70, inB = 0;
    const aw = view.w, ah = Math.max(120, view.h - inT - inB);
    const w = rect.R - rect.L, h = rect.B - rect.T;
    const tz = Math.min(1.5, Math.max(0.4, z * Math.min(aw / w, ah / h)));
    const m = cam.frame({ view, inset: { t: inT, b: inB }, rect, z, lo: 0.4, hi: 1.5 });
    expect(m.z).toBeCloseTo(z + (tz - z) * 0.07, 10);
    expect(m.dx).toBeCloseTo((view.l + aw / 2 - (rect.L + w / 2)) * 0.09, 10);
    expect(m.dy).toBeCloseTo((view.t + inT + ah / 2 - (rect.T + h / 2)) * 0.09, 10);
  });

  test('following moves the point toward the anchor, faster with a bigger k', () => {
    const slow = cam.follow({ view, point: { x: 100, y: 100 }, k: 0.14 });
    const fast = cam.follow({ view, point: { x: 100, y: 100 }, k: 0.2 });
    expect(slow.dx).toBeCloseTo((640 - 100) * 0.14);
    expect(slow.dy).toBeCloseTo((720 * 0.55 - 100) * 0.14);
    expect(fast.dx).toBeGreaterThan(slow.dx);
  });

  test('a stage letterboxes to its own shape and centres', () => {
    const wide = cam.letterbox(2000, 800, 1920, 1080);
    expect(wide.s).toBeCloseTo(800 / 1080);
    expect(wide.ty).toBeCloseTo(0);
    expect(wide.tx).toBeCloseTo((2000 - 1920 * wide.s) / 2);
    const tall = cam.letterbox(600, 1200, 1920, 1080);
    expect(tall.s).toBeCloseTo(600 / 1920);
    expect(tall.tx).toBeCloseTo(0);
  });

  test('a window onto a wide stage never slides past either edge', () => {
    expect(cam.slide(400, 1920, 1, 0)).toBe(0);
    expect(cam.slide(400, 1920, 1, 99999)).toBe(400 - 1920);
    expect(cam.slide(400, 1920, 1, 960)).toBe(400 / 2 - 960);
  });
});
