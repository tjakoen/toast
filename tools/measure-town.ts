// How long the town takes to draw a frame, on a host screen and a phone. Run it on a quiet machine:
// the numbers mean nothing under load, so it prints the load beside them.
//
//   bun run measure:town
//
// It drives headless Chromium on the real GPU and prints which renderer it got. The simulated phone is a
// phone-sized window with the processor slowed four times; it keeps the laptop's GPU, so a real device
// can still differ, and opening a page with ?fps on one shows its own numbers.

import { spawn } from 'node:child_process';
import { loadavg } from 'node:os';
import { chromium, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8794);
const BASE = `http://127.0.0.1:${PORT}`;
const SECONDS = 10;

await requireFreePort(PORT);
const server = spawn('bunx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], {
  cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore', detached: true,
});
const stop = () => { try { process.kill(-server.pid!, 'SIGTERM'); } catch {} };

async function ready() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    try { if ((await fetch(`${BASE}/host.html`)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('wrangler dev did not start');
}

/** `slowdown` divides the processor's speed, which is how a mid-range phone is stood in for here. */
async function measure(page: Page, label: string, slowdown = 1) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slowdown });
  await cdp.send('Performance.enable');
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  await page.bringToFront();
  const before = await read();
  const frames = await page.evaluate((ms) => new Promise<number[]>((resolve) => {
    const out: number[] = [];
    let last = performance.now();
    const end = last + ms;
    const tick = (now: number) => {
      out.push(now - last);
      last = now;
      if (now < end) requestAnimationFrame(tick); else resolve(out);
    };
    requestAnimationFrame(tick);
  }), SECONDS * 1000);
  const after = await read();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await cdp.detach();
  const sorted = [...frames].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]!.toFixed(1);
  const per = (key: string) => ((((after[key] ?? 0) - (before[key] ?? 0)) * 1000) / frames.length).toFixed(1);
  console.log(`${label}: ${frames.length} frames, median ${at(0.5)} ms, p95 ${at(0.95)}, p99 ${at(0.99)} | per frame task ${per('TaskDuration')} ms (script ${per('ScriptDuration')}, style ${per('RecalcStyleDuration')}, layout ${per('LayoutDuration')})`);
}

let browser;
try {
  await ready();
  browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] });
  const host = await (await browser.newContext({ viewport: { width: 1440, height: 810 } })).newPage();
  host.setDefaultTimeout(180_000);
  await host.goto(`${BASE}/host.html`);
  await host.locator('#create-room').click();
  await host.waitForFunction(() => (new URLSearchParams(location.search).get('code') ?? '').length === 4);
  const code = new URL(host.url()).searchParams.get('code')!;
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })).newPage();
  phone.setDefaultTimeout(180_000);
  await phone.goto(`${BASE}/play.html?code=${code}`);
  await phone.locator('#player-name').fill('Ana');
  await phone.locator('#join-form button[type=submit]').click();
  await phone.waitForFunction(() => document.body.classList.contains('in-town'));
  await host.waitForFunction(() => document.body.classList.contains('in-town'));
  await host.waitForTimeout(8000);

  console.log(`GL renderer: ${await host.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return info ? gl!.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
  })}`);
  console.log(`load averages before: ${loadavg().map((n) => n.toFixed(1)).join(' ')}`);
  // One page is measured at a time; the other is closed to drawing by not being in front.
  await measure(host, 'host town, 1 player');
  await measure(phone, 'phone town, 1 player, idle');
  await phone.keyboard.down('ArrowLeft');
  await measure(phone, 'phone town, walking');
  await phone.keyboard.up('ArrowLeft');

  const bots = Array.from({ length: 15 }, (_, i) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/room/${code}/ws?surface=play`);
    const id = `bot-${i}-${Date.now()}`;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: `Bot${i}`, avatar: 'toast-butter', pid: id, seat: `${id}-seat` }));
    return ws;
  });
  await host.waitForFunction(() => (document.getElementById('town')?.shadowRoot?.querySelectorAll('.pm').length ?? 0) >= 16);
  await host.waitForTimeout(3000);
  await measure(host, 'host town, 16 players');
  await measure(phone, 'phone town, 16 players, idle');
  await measure(phone, 'simulated mid-range phone (4x slower), 16 players, idle', 4);
  await phone.keyboard.down('ArrowRight');
  await measure(phone, 'simulated mid-range phone (4x slower), 16 players, walking', 4);
  await phone.keyboard.up('ArrowRight');
  console.log(`load averages after: ${loadavg().map((n) => n.toFixed(1)).join(' ')}`);
  for (const ws of bots) ws.close();
} finally {
  await browser?.close().catch(() => {});
  stop();
}
