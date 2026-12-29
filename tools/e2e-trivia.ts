// Browser session check for Trivia: a host screen and two phones play three questions through
// the lobby, answer, reveal, scores and back to town. Starts wrangler dev itself.
//
//   bun run e2e:trivia
//
// The pages load htmx and the ws extension from the bundled /vendor files, so this needs no network.

import { spawn } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8795);
const BASE = `http://127.0.0.1:${PORT}`;
const names = ['Ana', 'Ben'];

await requireFreePort(PORT);
const server = spawn('bunx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], {
  cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));
const stopServer = () => { try { process.kill(-server.pid!, 'SIGTERM'); } catch {} };

async function ready() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    try { if ((await fetch(`${BASE}/host.html`)).ok) return; } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`wrangler dev did not start:\n${serverLog.slice(-2000)}`);
}

function check(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
  console.log(`ok ${message}`);
}

async function hostClick(page: Page, text: string) {
  await page.evaluate(() => document.getElementById('host-more')?.setAttribute('open', '')); // game buttons sit in the fold
  await page.locator('#stage button', { hasText: text }).first().click();
}

async function waitText(page: Page, text: string) {
  await page.waitForFunction((t) => (document.querySelector('#stage')?.textContent ?? '').includes(t), text, { timeout: 60_000 });
}

let browser;
try {
  await ready();
  browser = await chromium.launch();
  const errors: string[] = [];
  const watch = (page: Page, label: string) => page.on('pageerror', (e: Error) => errors.push(`${label}: ${e.message}`));

  const host = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  host.setDefaultTimeout(150_000);
  watch(host, 'host');
  await host.goto(`${BASE}/host.html`, { waitUntil: 'load' });
  await host.locator('#create-room').click();
  await host.waitForFunction(() => (new URLSearchParams(location.search).get('code') ?? '').length === 4);
  const code = new URL(host.url()).searchParams.get('code')!;
  await waitText(host, 'Walk the town');
  // Note every sound the host screen asks for, so the reveal moment can be checked without ears.
  await host.evaluate(() => {
    const w = window as unknown as { Sfx: { play(name: string): void }; played: string[] };
    const real = w.Sfx.play;
    w.played = [];
    w.Sfx.play = (name) => { w.played.push(name); real(name); };
  });

  const phones: Page[] = [];
  for (const name of names) {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
    page.setDefaultTimeout(150_000);
    watch(page, name);
    await page.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'load' });
    await page.locator('#player-name').fill(name);
    await page.locator('#join-form button[type=submit]').click();
    await waitText(page, `You are in as ${name}`);
    phones.push(page);
  }
  await waitText(host, '2 in town');
  check(true, `host and ${phones.length} phones joined room ${code}`);

  await hostClick(host, 'Start Trivia');
  await waitText(host, 'Lobby');
  await host.locator('#stage select[name="on"]').first().waitFor();
  check(await host.locator('#stage select[name="on"]').first().inputValue() === '1', 'auto-advance defaults on in the Trivia lobby');
  check(await host.locator('#turn-clock').isHidden(), 'the phase clock stays hidden in the lobby');
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  check(true, 'the host sets the question count in the lobby');
  await hostClick(host, 'Start round 1');
  await host.waitForFunction(() => (document.querySelector<HTMLImageElement>('.rk-bg')?.getAttribute('src') ?? '').includes('/rooms/library/'));
  check((await host.locator('#room-banner-title').textContent())?.trim() === 'The Library', 'Trivia plays in the library and the banner names it');

  for (let round = 1; round <= 3; round++) {
    if (round > 1) await hostClick(host, `Next question (${round} of 3)`);
    await waitText(host, 'Open answers');
    if (round === 1) {
      await host.waitForFunction(() => {
        const el = document.getElementById('turn-clock');
        return !!el && !(el as HTMLElement).hidden && /Auto-advance in \d+s/.test(el.textContent ?? '');
      }, null, { timeout: 10_000 });
      const samples = await host.evaluate(() => new Promise<Array<{ s: number; pct: number }>>((resolve) => {
        const out: Array<{ s: number; pct: number }> = [];
        const id = setInterval(() => {
          const el = document.getElementById('turn-clock');
          const m = /(\d+)s/.exec(el?.textContent ?? '');
          if (m) out.push({ s: Number(m[1]), pct: Number(el?.style.getPropertyValue('--turn-pct') || 0) });
          if (out.length >= 5) { clearInterval(id); resolve(out); }
        }, 400);
      }));
      const secs = samples.map((v) => v.s), pcts = samples.map((v) => v.pct);
      check(secs.every((v, i) => i === 0 || v <= secs[i - 1]!), 'the phase clock counts down without oscillating');
      check(pcts.every((v, i) => i === 0 || v <= pcts[i - 1]!) && pcts[0]! > pcts[pcts.length - 1]!, 'the phase clock ring drains with the countdown');
    }
    await hostClick(host, 'Open answers');
    for (const phone of phones) {
      await phone.locator('button.answer-choice').first().waitFor({ timeout: 60_000 });
      if (round === 1) check(await phone.locator('#arena .pad').first().isHidden(), 'the movement pad folds away while the phone owes an answer');
      await phone.locator('button.answer-choice').first().click();
    }
    if (round === 1) {
      await host.waitForFunction(() => !!document.body.dataset.building, null, { timeout: 30_000, polling: 'raf' });
      check(await host.locator('#stage .answer-reveal').evaluate((el) => getComputedStyle(el).opacity) === '0', 'the host holds the answer back for a short build');
      await host.waitForFunction(() => !document.body.dataset.building, null, { timeout: 10_000 });
    }
    await host.locator('#stage .trivia-answers li.correct').waitFor({ timeout: 60_000 });
    for (const phone of phones) await waitText(phone, 'Correct answer:');
    if (round === 1) check(await phones[0]!.locator('#arena .pad').first().isVisible(), 'the pad comes back once the answer is in');
    if (round === 1) check(true, 'the reveal marks the correct option on the host and phones');
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');
  await waitText(phones[0]!, 'Waiting for the host to start');
  check(true, 'three Trivia questions finish and everyone lands back in town');
  const played = await host.evaluate(() => (window as unknown as { played: string[] }).played);
  check(['go', 'tick', 'bell'].every((s) => played.includes(s)), `the host screen played the answer and reveal sounds (${[...new Set(played)].join(', ')})`);
  check(await host.locator('#turn-clock').isHidden(), 'the phase clock hides back in town');
  check(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  console.log(`E2E Trivia passed: room ${code}`);
} finally {
  await browser?.close().catch(() => {});
  stopServer();
}
