// Browser session check for M1: a host screen and three phones play Hot Takes (five classic
// rounds, then six Split Decision rounds), with refreshes mid-game. Starts wrangler dev itself.
//
//   bun run e2e:game
//
// The pages load htmx and the ws extension from jsdelivr, so this needs network access.

import { spawn } from 'node:child_process';
import { chromium, type Page } from 'playwright';

const PORT = Number(process.env.PORT ?? 8791);
const BASE = `http://127.0.0.1:${PORT}`;
const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
const names = ['Ana', 'Ben', 'Carla'];

const server = spawn('bunx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], {
  cwd: new URL('..', import.meta.url).pathname,
  stdio: ['ignore', 'pipe', 'pipe'],
  detached: true,
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));
const stopServer = () => {
  try { process.kill(-server.pid!, 'SIGTERM'); } catch {}
};

async function ready(): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/host.html`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`wrangler dev did not start:\n${serverLog.slice(-2000)}`);
}

function check(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
  console.log(`ok ${message}`);
}

async function hostClick(page: Page, text: string) {
  await page.locator('#stage button', { hasText: text }).first().click();
}

async function waitText(page: Page, text: string, timeout = 15_000) {
  await page.waitForFunction(
    (t) => (document.querySelector('#stage')?.textContent ?? '').includes(t),
    text,
    { timeout },
  );
}

let browser;
try {
  await ready();
  browser = await chromium.launch();
  const errors: string[] = [];
  const watch = (page: Page, label: string) => {
    page.on('pageerror', (e: Error) => errors.push(`${label}: ${e.message}`));
  };

  const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const host = await hostCtx.newPage();
  watch(host, 'host');
  await host.goto(`${BASE}/host.html?code=${code}`, { waitUntil: 'load' });
  await waitText(host, 'Start a game');

  const phones: Page[] = [];
  for (const name of names) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    watch(page, name);
    await page.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'load' });
    await page.locator('#player-name').fill(name);
    await page.locator('#join-form button').click();
    await waitText(page, `You are in as ${name}`);
    phones.push(page);
  }
  await waitText(host, '3 joined');
  check(true, `host and ${phones.length} phones joined room ${code}`);

  // A taken name shows the reason and brings the join form back.
  const dupCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const dup = await dupCtx.newPage();
  watch(dup, 'dup');
  await dup.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'load' });
  await dup.locator('#player-name').fill('Ana');
  await dup.locator('#join-form button').click();
  await dup.waitForFunction(() => (document.querySelector('#toast-error')?.textContent ?? '').includes('already here'));
  check(await dup.locator('#join-form').isVisible(), 'a failed join explains why and brings the form back');
  await dupCtx.close();

  // Another browser with the room code cannot claim the host screen.
  const strangerCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const stranger = await strangerCtx.newPage();
  watch(stranger, 'stranger');
  await stranger.goto(`${BASE}/host.html?code=${code}`, { waitUntil: 'load' });
  await stranger.waitForFunction(() => (document.querySelector('#toast-error')?.textContent ?? '').includes('does not control this room'));
  const leaked = await stranger.locator('#stage').textContent();
  check(
    !(leaked ?? '').includes('Start a game') && !(leaked ?? '').includes('Start round'),
    'a second host screen with the code is refused the host controls',
  );
  await strangerCtx.close();

  // Classic Hot Takes, five rounds.
  await hostClick(host, 'Start Hot Takes');
  await waitText(host, 'Lobby');
  await hostClick(host, 'Start round 1');
  await waitText(host, 'The take');
  await waitText(phones[0]!, 'Get ready to vote');
  check(true, 'classic round 1 prompt reached host and phones');

  // Refresh a phone and the host during round 1 before voting opens.
  await phones[2]!.reload({ waitUntil: 'load' });
  await waitText(phones[2]!, 'Get ready to vote');
  await host.reload({ waitUntil: 'load' });
  await waitText(host, 'The take');
  check(true, 'phone and host refresh keep the round and seats');

  const classicVotes: Array<[number, 'agree' | 'disagree']> = [[0, 'agree'], [1, 'agree'], [2, 'disagree']];
  for (let round = 1; round <= 5; round++) {
    if (round > 1) {
      await hostClick(host, `Next take (${round} of 5)`);
      await waitText(host, 'The take');
    }
    await hostClick(host, 'Open voting');
    for (let i = 0; i < phones.length; i++) {
      const phone = phones[i]!;
      await phone.locator('button.vote').first().waitFor({ timeout: 15_000 });
      const choice = classicVotes[i]![1];
      await phone.locator(`button.vote.${choice}`).click();
    }
    await waitText(host, '3 of 3 voted');
    await hostClick(host, 'Reveal result');
    await waitText(host, 'Agree');
    await waitText(phones[2]!, 'You earned');
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
    if (round === 1) {
      const score = await phones[2]!.locator('.your-score').textContent();
      check(score?.includes('150') ?? false, 'minority voter Carla has 150 after round 1');
    }
  }
  await hostClick(host, 'Finish game');
  await waitText(host, 'Start a game');
  await waitText(phones[0]!, 'Waiting for the host to start');
  const classicTotal = await phones[0]!.locator('.your-score').textContent();
  check(classicTotal?.includes('500') ?? false, 'after five classic rounds Ana has 500 (5 x majority +100)');
  await host.screenshot({ path: 'artifacts/runs/2026-12-19-m1-hot-takes-host.png' });
  await phones[0]!.screenshot({ path: 'artifacts/runs/2026-12-19-m1-hot-takes-phone.png' });

  // Split Decision, six rounds (two authored rounds each, all ties).
  await hostClick(host, 'Start Split Decision');
  await waitText(host, 'Lobby');
  await hostClick(host, 'Start round 1');
  for (let round = 1; round <= 6; round++) {
    const author = (round - 1) % 3;
    const authorPhone = phones[author]!;
    if (round > 1) {
      await hostClick(host, `Next take (${round} of 6)`);
    }
    await authorPhone.locator('textarea[name="text"]').waitFor({ timeout: 15_000 });
    await authorPhone.locator('textarea[name="text"]').fill(`Take ${round}: tabs over spaces.`);
    await authorPhone.locator('.take-form button').click();
    await waitText(authorPhone, 'sit this vote out');
    const voters = [0, 1, 2].filter((i) => i !== author);
    await phones[voters[0]!]!.locator('button.vote.agree').click();
    await phones[voters[1]!]!.locator('button.vote.disagree').click();
    await waitText(host, '2 of 2 voted');
    await hostClick(host, 'Reveal result');
    await waitText(host, 'DEAD EVEN');
    await waitText(authorPhone, 'Your take scored +300');
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
    if (round === 3) {
      await phones[1]!.reload({ waitUntil: 'load' });
      await waitText(phones[1]!, 'Scores');
      const score = await phones[1]!.locator('.your-score').textContent();
      check(score?.includes('1000') ?? false, 'Ben refreshed mid-game and kept his 1000 points');
    }
  }
  await hostClick(host, 'Finish game');
  await waitText(host, 'Start a game');
  await waitText(phones[0]!, 'Waiting for the host to start');
  const splitTotal = await phones[0]!.locator('.your-score').textContent();
  check(splitTotal?.includes('1500') ?? false, 'Split Decision added 1000: author 300 twice, voter 100 four times');
  check(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  console.log(`E2E game passed: room ${code}`);
} finally {
  await browser?.close().catch(() => {});
  stopServer();
}
