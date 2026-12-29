// Accessibility audit with axe-core over the main static pages and a live Trivia room.
// Starts wrangler dev itself unless TOAST_URL points at a running server.
//
//   bun run a11y

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8794);
const BASE = process.env.TOAST_URL ?? `http://127.0.0.1:${PORT}`;
if (!process.env.TOAST_URL) await requireFreePort(PORT);
const server = process.env.TOAST_URL ? null : spawn('bun', ['x', 'wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore', detached: true });
const stop = () => { if (server?.pid) try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone */ } };
const axeSource = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');

async function ready() {
  const end = Date.now() + 120_000;
  while (Date.now() < end) { try { if ((await fetch(`${BASE}/host.html`)).ok) return; } catch { /* wait */ } await new Promise((r) => setTimeout(r, 300)); }
  throw new Error('server did not start');
}

interface Violation { id: string; impact: string | null; help: string; nodes: Array<{ target: string[]; failureSummary?: string }>; }
const results: Array<{ screen: string; violations: Violation[] }> = [];

async function audit(page: Page, screen: string) {
  await page.waitForTimeout(1200);
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: Document, opts: object) => Promise<{ violations: unknown[] }> } }).axe;
    const res = await axe.run(document, { resultTypes: ['violations'] });
    return res.violations as Violation[];
  });
  results.push({ screen, violations });
  console.log(`${violations.length ? 'FAIL' : 'ok  '} ${screen}: ${violations.map((v) => `${v.id} (${v.nodes.length})`).join(', ') || 'no violations'}`);
}

let browser;
const pageErrors: string[] = [];
try {
  await ready();
  browser = await chromium.launch();
  const watch = (page: Page, label: string) => page.on('pageerror', (e) => { pageErrors.push(`${label}: ${e.message}`); console.log(`pageerror ${label}: ${e.message}`); });
  const host = await (await browser.newContext({ viewport: { width: 1440, height: 810 } })).newPage();
  host.setDefaultTimeout(60_000);
  watch(host, 'host');

  const landing = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await landing.goto(`${BASE}/`, { waitUntil: 'load' });
  await audit(landing, 'landing');
  await landing.evaluate(() => { document.documentElement.dataset.colorScheme = 'dark'; });
  await audit(landing, 'landing (dark)');
  await landing.emulateMedia({ reducedMotion: 'reduce' });
  await audit(landing, 'landing (reduced motion)');
  await landing.emulateMedia({ reducedMotion: 'no-preference' });
  await landing.evaluate(() => { delete document.documentElement.dataset.colorScheme; });
  const avatar = await (await browser.newContext({ viewport: { width: 1100, height: 800 } })).newPage();
  await avatar.goto(`${BASE}/avatar.html`, { waitUntil: 'load' });
  await audit(avatar, 'avatar builder');

  await host.goto(`${BASE}/host.html`, { waitUntil: 'load' });
  await audit(host, 'host start');
  await host.locator('#create-room').click();
  await host.waitForURL(/code=/, { waitUntil: 'commit' });
  const code = new URL(host.url()).searchParams.get('code')!;
  await host.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('Walk the town'));

  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cy', 'Dee']) {
    const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
    p.setDefaultTimeout(60_000);
    watch(p, name);
    await p.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'load' });
    await p.locator('#player-name').waitFor();
    if (name === 'Ana') await audit(p, 'phone join');
    await p.locator('#player-name').fill(name);
    await p.locator('#join-form button[type=submit]').click();
    await p.waitForFunction(() => document.body.classList.contains('in-town'), null, { timeout: 60_000 });
    phones.push(p);
  }
  await host.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('4 in town'));
  await host.waitForTimeout(1200);
  await audit(host, 'host town');
  await audit(phones[0]!, 'phone town');
  // The town Settings sheet, where Appearance and Sound moved.
  await host.locator('#town .setbtn').click();
  await host.locator('#town .sheet.settings').waitFor({ state: 'visible' });
  await audit(host, 'host town settings');
  await host.locator('#town .sheet.settings .x').click();
  await phones[0]!.evaluate(() => {
    const help = document.getElementById('town')?.shadowRoot?.querySelector('.sheet.help') as HTMLElement | null;
    if (help && !help.hidden) (help.querySelector('.card .x') as HTMLElement | null)?.click();
  });
  await phones[0]!.locator('#town .setbtn').click();
  await phones[0]!.locator('#town .sheet.settings').waitFor({ state: 'visible' });
  await audit(phones[0]!, 'phone town settings');
  await phones[0]!.locator('#town .sheet.settings .x').click();

  const hostClick = async (text: string) => {
  await host.evaluate(() => document.getElementById('host-more')?.setAttribute('open', '')); // game buttons sit in the fold
  await host.locator('#stage button', { hasText: text }).first().click();
};
  const waitHost = (text: string) => host.waitForFunction((x) => (document.querySelector('#stage')?.textContent ?? '').includes(x), text, { timeout: 60_000 });

  // Category Clash lobby, question and answer screens.
  await hostClick('Start Category Clash');
  await waitHost('Lobby');
  await audit(host, 'host Category Clash lobby');
  await phones[0]!.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('Get ready'));
  await audit(phones[0]!, 'phone Category Clash lobby');
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  await hostClick('Start clue 1');
  await waitHost('Open answers');
  await audit(host, 'host Category Clash clue');
  await hostClick('Open answers');
  await Promise.all(phones.map((p) => p.locator('#stage input[name="text"]').waitFor()));
  await audit(host, 'host Category Clash answering');
  await audit(phones[0]!, 'phone Category Clash answer');
  for (const p of phones) await p.locator('#stage input[name="text"]').fill('S3');
  for (const p of phones) await p.locator('#stage .clash-answer-form button').click();
  await waitHost('Answer:');
  await audit(host, 'host Category Clash reveal');
  await audit(phones[0]!, 'phone Category Clash reveal');
  for (let round = 1; round <= 3; round++) {
    await hostClick('Show scores');
    await waitHost('Scores');
    if (round === 3) { await hostClick('Back to town'); await waitHost('Walk the town'); break; }
    await hostClick(`Next clue (${round + 1} of 3)`);
    if (round + 1 === 3) {
      await waitHost('have bet');
      await audit(host, 'host Category Clash betting');
      await audit(phones[0]!, 'phone Category Clash bet');
      await hostClick('Show the clue');
    } else {
      await waitHost('Open answers');
      await hostClick('Open answers');
    }
    await Promise.all(phones.map((p) => p.locator('#stage input[name="text"]').waitFor()));
    for (const p of phones) await p.locator('#stage input[name="text"]').fill('S3');
    for (const p of phones) await p.locator('#stage .clash-answer-form button').click();
    await waitHost('Answer:');
  }

  // Name That Stack Trace lobby, question and answer screens.
  await hostClick('Start Name That Stack Trace');
  await waitHost('Lobby');
  await audit(host, 'host Stack Trace lobby');
  await phones[0]!.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('Get ready'));
  await audit(phones[0]!, 'phone Stack Trace lobby');
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  await hostClick('Start trace 1');
  await waitHost('Open answers');
  await audit(host, 'host Stack Trace question');
  await hostClick('Open answers');
  await Promise.all(phones.map((p) => p.locator('#stage button.answer-choice').first().waitFor()));
  await audit(host, 'host Stack Trace answering');
  await audit(phones[0]!, 'phone Stack Trace answers');
  for (const p of phones) await p.locator('#stage button.answer-choice').first().click();
  await host.locator('#stage .trivia-answers li.correct').waitFor();
  await audit(host, 'host Stack Trace reveal');
  await audit(phones[0]!, 'phone Stack Trace reveal');
  for (let round = 1; round <= 3; round++) {
    await hostClick('Show scores');
    await waitHost('Scores');
    if (round === 3) { await hostClick('Back to town'); await waitHost('Walk the town'); break; }
    await hostClick(`Next trace (${round + 1} of 3)`);
    await waitHost('Open answers');
    await hostClick('Open answers');
    await Promise.all(phones.map((p) => p.locator('#stage button.answer-choice').first().waitFor()));
    for (const p of phones) await p.locator('#stage button.answer-choice').first().click();
    await host.locator('#stage .trivia-answers li.correct').waitFor();
  }

  await hostClick('Start Trivia');
  await host.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('Lobby'));
  await audit(host, 'host Trivia lobby');
  await phones[0]!.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('Get ready'));
  await audit(phones[0]!, 'phone Trivia lobby');

  await host.locator('#stage button', { hasText: 'Start round 1' }).click();
  await host.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('Open answers'));
  await audit(host, 'host Trivia question');
  await host.locator('#stage button', { hasText: 'Open answers' }).click();
  await phones[0]!.waitForFunction(() => document.querySelector('button.answer-choice') !== null);
  await audit(phones[0]!, 'phone Trivia answers');
  // The same game screens in dark appearance.
  await host.evaluate(() => { document.documentElement.dataset.colorScheme = 'dark'; });
  await phones[0]!.evaluate(() => { document.documentElement.dataset.colorScheme = 'dark'; });
  await audit(host, 'host Trivia question (dark)');
  await audit(phones[0]!, 'phone Trivia answers (dark)');
  await host.evaluate(() => { delete document.documentElement.dataset.colorScheme; });
  await phones[0]!.evaluate(() => { delete document.documentElement.dataset.colorScheme; });

  const total = results.reduce((n, r) => n + r.violations.length, 0);
  if (total) {
    for (const r of results) for (const v of r.violations) {
      console.log(`\n${r.screen}: ${v.id} [${v.impact}] ${v.help}`);
      for (const n of v.nodes.slice(0, 4)) console.log(`  ${n.target.join(' ')} :: ${(n.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 180)}`);
    }
  }
  if (pageErrors.length) {
    console.log(`\nPage errors (${pageErrors.length}):`);
    for (const e of pageErrors) console.log(`  ${e}`);
  }
  if (total || pageErrors.length) process.exitCode = 1;
  else console.log('\nAccessibility audit passed.');
} finally {
  await browser?.close().catch(() => {});
  stop();
}
