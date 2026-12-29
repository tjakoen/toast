// Browser check for the M2 answer games: four phones play a short Category Clash board (with a
// final wager) and then Name That Stack Trace in the Library. Starts wrangler dev itself.
//
//   bun run e2e:answer-games

import { spawn } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8798);
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.env.TOAST_SCREENSHOTS;

await requireFreePort(PORT);
const server = spawn('bunx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], {
  cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
});
let log = '';
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));
const stop = () => { try { process.kill(-server.pid!, 'SIGTERM'); } catch {} };

function check(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
  console.log(`ok ${message}`);
}
async function ready() {
  const end = Date.now() + 120_000;
  while (Date.now() < end) {
    try { if ((await fetch(`${BASE}/host.html`)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`wrangler dev did not start:\n${log.slice(-2000)}`);
}
async function shot(page: Page, name: string) {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
}
async function hostClick(host: Page, text: string) {
  await host.evaluate(() => document.getElementById('host-more')?.setAttribute('open', '')); // game buttons sit in the fold
  await host.locator('#stage button', { hasText: text }).first().click({ timeout: 30_000 });
}
const waitText = (page: Page, text: string, timeout = 60_000) =>
  page.waitForFunction((t) => (document.getElementById('stage')?.textContent ?? '').includes(t), text, { timeout });

let browser;
try {
  await ready();
  browser = await chromium.launch();
  const errors: string[] = [];
  const watch = (page: Page, who: string) => {
    page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`${who}: ${m.text()}`); });
  };

  const host = await (await browser.newContext({ viewport: { width: 1440, height: 810 } })).newPage();
  host.setDefaultTimeout(150_000);
  watch(host, 'host');
  await host.goto(`${BASE}/host.html`, { waitUntil: 'domcontentloaded' });
  await host.locator('#create-room').click();
  await host.waitForURL(/code=/);
  const code = new URL(host.url()).searchParams.get('code')!;
  await host.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('Walk the town'));

  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cy', 'Dee']) {
    const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
    phone.setDefaultTimeout(150_000);
    watch(phone, name);
    await phone.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'domcontentloaded' });
    await phone.locator('#player-name').fill(name);
    await phone.locator('#join-form button[type=submit]').click();
    await waitText(phone, `You are in as ${name}`);
    phones.push(phone);
  }
  await waitText(host, '4 in town');
  check(true, `host and ${phones.length} phones joined room ${code}`);

  // ---- Category Clash: three clues, with the final clue wagered.
  await hostClick(host, 'Start Category Clash');
  await waitText(host, 'Lobby');
  await host.locator('#stage[data-room-id="townhall"]').waitFor({ state: 'attached' });
  check((await host.locator('#room-banner-title').textContent())?.trim() === 'The Town Hall', 'Category Clash plays in the Town Hall room');
  check(await host.locator('#stage select[name="wagers"]').inputValue() === '1', 'final-clue wagers are on by default');
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  await hostClick(host, 'Start clue 1');
  await waitText(host, 'Open answers');
  await host.locator('.clash-board').waitFor();
  check((await host.locator('.clash-board .clash-col').count()) === 4, 'the host board paints four category columns');
  await shot(host, 'clash-host-prompt');
  for (let round = 1; round <= 3; round++) {
    if (round > 1) {
      await hostClick(host, `Next clue (${round} of 3)`);
      await waitText(host, round === 3 ? 'have bet' : 'Open answers');
    }
    if (round === 3) {
      check((await host.locator('#stage blockquote').count()) === 0, 'the final clue is hidden while players bet');
      for (const phone of phones) {
        await phone.locator('#stage input[name="value"]').fill('100');
        await phone.locator('#stage .take-form button').click();
      }
      await waitText(host, '4 of 4 have bet');
      await shot(phones[0]!, 'clash-phone-wager');
      await hostClick(host, 'Show the clue');
    } else {
      await hostClick(host, 'Open answers');
    }
    for (const [i, phone] of phones.entries()) {
      await phone.locator('#stage input[name="text"]').waitFor({ timeout: 30_000 });
      const answers = round === 1 ? ['S3', 's3', 'wrong', 'Amazon S3'] : round === 2 ? ['git switch -c', 'git checkout -b', 'nope', 'nope'] : ['404', '500', '404', 'nope'];
      await phone.locator('#stage input[name="text"]').fill(answers[i]!);
      await phone.locator('#stage .clash-answer-form button').click();
    }
    await waitText(host, 'Answer:');
    check((await host.locator('.clash-results li').count()) === 4, `clue ${round} shows every submitted answer`);
    await phones[0]!.waitForFunction(() => (document.getElementById('stage')?.textContent ?? '').includes('You answered:'));
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  check((await host.locator('#stage').innerText()).includes('Dee'), 'Category Clash scores every player');
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');
  await waitText(host.locator('#stage'), 'Walk the town').catch(() => {});
  for (const phone of phones) await waitText(phone, 'Waiting for the host to start');
  check(true, 'Category Clash finishes back in town');

  // ---- Name That Stack Trace: three snippets in the Library.
  await hostClick(host, 'Start Name That Stack Trace');
  await waitText(host, 'Lobby');
  await host.locator('#stage[data-room-id="library"]').waitFor({ state: 'attached' });
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  await hostClick(host, 'Start trace 1');
  await waitText(host, 'Open answers');
  const codeText = await host.locator('.stack-error').innerText();
  check(codeText.length > 10, 'the host board prints the error snippet');
  await shot(host, 'stack-host-prompt');
  for (let round = 1; round <= 3; round++) {
    if (round > 1) {
      await hostClick(host, `Next trace (${round} of 3)`);
      await waitText(host, 'Open answers');
    }
    await hostClick(host, 'Open answers');
    for (const [i, phone] of phones.entries()) {
      await phone.locator('#stage button.answer-choice').first().waitFor({ timeout: 30_000 });
      await phone.locator('#stage button.answer-choice').nth(i % 4).click();
    }
    await host.locator('#stage .trivia-answers li.correct').waitFor();
    for (const phone of phones) await waitText(phone, 'Correct answer:');
    if (round === 1) await shot(phones[0]!, 'stack-phone-answer');
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');
  check(true, 'Name That Stack Trace finishes back in town');

  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  console.log(`E2E answer games passed: room ${code}`);
} finally {
  await browser?.close().catch(() => {});
  stop();
}
