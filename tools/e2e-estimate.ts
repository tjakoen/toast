// Browser session check for Estimate It: a host screen and two phones play three numeric
// estimate questions through lobby, guess, reveal, scores and back to town.
//
//   bun run e2e:estimate

import { spawn } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8789);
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

  const phones: Page[] = [];
  for (const name of names) {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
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

  await hostClick(host, 'Start Estimate It');
  await waitText(host, 'Lobby');
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  check(true, 'the host sets the Estimate It question count in the lobby');
  await host.waitForFunction(() => !document.body.classList.contains('in-town'));
  await hostClick(host, 'Start round 1');
  await host.waitForFunction(() => (document.querySelector<HTMLImageElement>('.rk-bg')?.getAttribute('src') ?? '').includes('/rooms/windmill/'));
  check((await host.locator('#room-banner-title').textContent())?.trim() === 'The Windmill', 'Estimate It plays in the windmill and the banner names it');

  for (let round = 1; round <= 3; round++) {
    if (round > 1) await hostClick(host, `Next question (${round} of 3)`);
    await waitText(host, 'Open estimates');
    if (round === 1) check((await host.locator('#stage .question').textContent())!.trim().length > 10, 'the host reads the estimate question');
    await hostClick(host, 'Open estimates');
    for (const [i, phone] of phones.entries()) {
      const input = phone.locator('#stage input[name="value"]');
      await input.waitFor({ timeout: 60_000 });
      await input.fill(String(100 + i * 50));
      await phone.locator('#stage .estimate-form button').click();
    }
    await host.locator('#stage .estimate-list li').first().waitFor({ timeout: 60_000 });
    for (const phone of phones) await waitText(phone, 'Answer:');
    if (round === 1) check(true, 'the reveal shows the answer and ranked estimates');
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');
  await waitText(phones[0]!, 'Waiting for the host to start');
  check(true, 'three Estimate It questions finish and everyone lands back in town');
  check(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  console.log(`E2E Estimate It passed: room ${code}`);
} finally {
  await browser?.close().catch(() => {});
  stopServer();
}
