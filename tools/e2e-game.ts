// Browser session check for M1: a host screen and three phones play Hot Takes (five classic
// rounds, then six Split Decision rounds), with refreshes mid-game. Starts wrangler dev itself.
//
//   bun run e2e:game
//
// The pages load htmx and the ws extension from the bundled /vendor files, so this needs no network.

import { CHRISTMAS_TAKES } from '../src/hot-takes.ts';
import { spawn } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8791);
const BASE = `http://127.0.0.1:${PORT}`;
const names = ['Ana', 'Ben', 'Carla'];
const screenshotDir = process.env.TOAST_SCREENSHOTS;

async function capture(page: Page, name: string) {
  if (screenshotDir) await page.screenshot({ path: `${screenshotDir}/${name}.png`, fullPage: true });
}

await requireFreePort(PORT);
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
  await page.evaluate(() => document.getElementById('host-more')?.setAttribute('open', '')); // game buttons sit in the fold
  await page.locator('#stage button', { hasText: text }).first().click();
}

async function waitText(page: Page, text: string, timeout = 60_000) {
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
  host.setDefaultTimeout(150_000);
  watch(host, 'host');
  await host.goto(`${BASE}/host.html`, { waitUntil: 'load' });
  await capture(host, '00-host-entry');
  await host.locator('#create-room').click();
  await host.waitForFunction(() => (new URLSearchParams(location.search).get('code') ?? '').length === 4);
  const code = new URL(host.url()).searchParams.get('code')!;
  await waitText(host, 'Walk the town');
  const joinLink = host.locator('#join-link');
  check(await joinLink.getAttribute('href') === `/play?code=${code}`, 'the host invite opens the current room on a phone');
  await host.waitForFunction(() => (document.querySelector<HTMLImageElement>('#join-qr')?.naturalWidth ?? 0) > 0);
  check(true, 'the room QR renders on the host invite');
  const missing = code === 'BBBB' ? 'CCCC' : 'BBBB';
  const missingRoom = await fetch(`${BASE}/room/${missing}/ws?surface=play`);
  check(missingRoom.status === 404, 'a mistyped room code has no joinable room');
  const badCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const badCode = await badCtx.newPage();
  watch(badCode, 'bad-code');
  await badCode.goto(`${BASE}/play.html?code=${missing}`, { waitUntil: 'load' });
  await badCode.waitForFunction((c) => (document.querySelector('#code-error')?.textContent ?? '').includes(`Room ${c} does not exist`), missing);
  check(await badCode.locator('#code-form').isVisible(), 'a mistyped room code on a phone shows the code form');
  check(await badCode.locator('#room').isHidden(), 'a mistyped room code on a phone does not open the room');
  check((await badCode.locator('#code-form input[name="code"]').inputValue()) === missing, 'a mistyped room code stays in the code field');
  await badCtx.close();

  const phones: Page[] = [];
  for (const name of names) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(150_000);
    watch(page, name);
    await page.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'load' });
    if (name === 'Ana') {
      await page.locator('#player-name').waitFor();
      await capture(page, '00-phone-join');
    }
    await page.locator('#player-name').fill(name);
    await page.locator('#join-form button[type=submit]').click();
    await waitText(page, `You are in as ${name}`);
    phones.push(page);
  }
  await waitText(host, '3 in town');
  check(true, `host and ${phones.length} phones joined room ${code}`);
  await host.evaluate(() => document.getElementById('host-more')?.setAttribute('open', ''));
  await host.getByLabel('Room theme').selectOption('halloween');
  await host.locator('#stage[data-room-theme="halloween"]').waitFor({ state: 'attached' });
  await phones[0]!.locator('#stage[data-room-theme="halloween"]').waitFor({ state: 'attached' });
  check(true, 'Halloween reaches the phone and updates the lobby');
  await capture(host, '05-halloween-host-lobby');
  await capture(phones[0]!, '06-halloween-phone-ready');

  // Appearance moved into the town's own Settings sheet.
  const closeTownHelp = (page: Page) => page.evaluate(() => {
    const help = document.getElementById('town')?.shadowRoot?.querySelector('.sheet.help') as HTMLElement | null;
    if (help && !help.hidden) (help.querySelector('.card .x') as HTMLElement | null)?.click();
  });
  const setAppearance = async (page: Page, mode: string) => {
    await closeTownHelp(page);
    await page.locator('#town .setbtn').click();
    const select = page.locator('#town .sheet.settings select.set-appearance');
    await select.waitFor({ state: 'visible' });
    await select.selectOption(mode);
    await page.locator('#town .sheet.settings .x').click();
  };
  await setAppearance(host, 'dark');
  await host.reload({ waitUntil: 'load' });
  await waitText(host, '3 in town');
  check(await host.locator('html').getAttribute('data-color-scheme') === 'dark', 'appearance survives a reload');
  await setAppearance(phones[0]!, 'light');
  await host.evaluate(() => document.getElementById('host-more')?.setAttribute('open', ''));
  await host.getByLabel('Room theme').selectOption('christmas');
  for (const screen of [host, ...phones]) {
    await screen.locator('#stage[data-room-theme="christmas"]').waitFor({ state: 'attached' });
  }
  check(await phones[0]!.locator('html').getAttribute('data-color-scheme') === 'light', 'the room theme reaches every phone without changing local appearance');

  // A taken name shows the reason and brings the join form back.
  const dupCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const dup = await dupCtx.newPage();
  watch(dup, 'dup');
  await dup.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'load' });
  await dup.locator('#player-name').fill('Ana');
  await dup.locator('#join-form button[type=submit]').click();
  await dup.waitForFunction(() => (document.querySelector('#toast-error')?.textContent ?? '').includes('already here'));
  check(await dup.locator('#join-form').isVisible(), 'a failed join explains why and brings the form back');
  await dupCtx.close();

  // A rejected action after joining (here a vote while no game runs) shows the error
  // without bringing the join form back over the game screen.
  await phones[0]!.evaluate(() => {
    const form = document.createElement('form');
    form.setAttribute('ws-send', '');
    form.innerHTML = '<input type="hidden" name="t" value="act"><input type="hidden" name="action" value="vote"><input type="hidden" name="round" value="1"><input type="hidden" name="game" value="1"><input type="hidden" name="choice" value="agree">';
    document.getElementById('room')!.appendChild(form);
    (window as unknown as { htmx: { process: (el: Element) => void } }).htmx.process(form);
    form.requestSubmit();
    setTimeout(() => form.remove(), 500);
  });
  await phones[0]!.waitForFunction(() => (document.querySelector('#toast-error')?.textContent ?? '').includes('No game is running'));
  check(
    !(await phones[0]!.locator('#join-form').isVisible()),
    'a rejected action after joining shows the error and keeps the game screen',
  );

  // A rejected automatic reconnect after joining must bring the join form back, then let the
  // phone recover with its own saved id. A fresh id with Ana's name is refused by the name check
  // before any seat secret is considered.
  const anaPid = await phones[0]!.evaluate(() => localStorage.getItem('toast:pid'));
  if (!anaPid) throw new Error('missing saved player id');
  await phones[0]!.evaluate((badPid) => {
    (document.getElementById('auto-pid') as HTMLInputElement).value = badPid;
    document.body.dispatchEvent(new Event('htmx:wsOpen'));
  }, 'other-' + Date.now());
  await phones[0]!.waitForFunction(() => (document.querySelector('#toast-error')?.textContent ?? '').includes('already here'));
  check(await phones[0]!.locator('#join-form').isVisible(), 'a rejected automatic rejoin after joining brings the join form back');
  await phones[0]!.evaluate((pid) => {
    (document.getElementById('auto-pid') as HTMLInputElement).value = pid;
  }, anaPid);
  await phones[0]!.locator('#join-form button[type=submit]').click();
  await phones[0]!.waitForFunction(() => (document.querySelector('#toast-error')?.textContent ?? '').trim() === '');
  check(!(await phones[0]!.locator('#join-form').isVisible()), 'joining again after a rejected reconnect restores the game screen');

  // Another browser with the room code cannot open or claim the host screen.
  const strangerCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const stranger = await strangerCtx.newPage();
  watch(stranger, 'stranger');
  await stranger.goto(`${BASE}/host.html?code=${code}`, { waitUntil: 'load' });
  await stranger.waitForFunction(() => (document.querySelector('#start-error')?.textContent ?? '').includes('another browser'));
  check(!(await stranger.locator('#room').isVisible()), 'a second browser without the room key cannot open the host screen');
  await stranger.locator('#create-room').click();
  await stranger.waitForFunction((old) => {
    const c = new URLSearchParams(location.search).get('code');
    return !!c && c.length === 4 && c !== old;
  }, code);
  check(new URL(stranger.url()).searchParams.get('code') !== code, 'the create room button works from a host link without the key');
  await stranger.evaluate((c) => localStorage.setItem('toast:host:' + c, 'bogus-key-0123456789'), code);
  await stranger.goto(`${BASE}/host.html?code=${code}`, { waitUntil: 'load' });
  await stranger.waitForFunction(() => (document.querySelector('#toast-error')?.textContent ?? '').includes('does not control this room'));
  const leaked = await stranger.locator('#stage').textContent();
  check(
    !(leaked ?? '').includes('Walk the town') && !(leaked ?? '').includes('Start round'),
    'a second host screen with a wrong key is refused the host controls',
  );
  await strangerCtx.close();

  // Classic Hot Takes, five rounds.
  await hostClick(host, 'Start Hot Takes');
  await waitText(host, 'Lobby');
  await hostClick(host, 'Start round 1');
  await waitText(host, 'The take');
  await waitText(phones[0]!, 'Get ready to vote');
  // The room shuffles its deck, so take whichever holiday take the host shows and follow it to a phone.
  await host.waitForFunction((takes) => takes.some((t) => document.body.innerText.includes(t)), [...CHRISTMAS_TAKES], { timeout: 60_000 });
  const hostText = await host.locator('body').innerText();
  await waitText(phones[0]!, CHRISTMAS_TAKES.find((t) => hostText.includes(t))!);
  check(true, 'Christmas supplies the Classic take on the host and phone');
  await capture(host, '01-oven-christmas-host-prompt');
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
    if (round === 1) {
      await phones[0]!.locator('button.vote.agree').waitFor();
      await capture(phones[0]!, '02-oven-christmas-phone-vote');
    }
    for (let i = 0; i < phones.length; i++) {
      const phone = phones[i]!;
      await phone.locator('button.vote').first().waitFor({ timeout: 60_000 });
      const choice = classicVotes[i]![1];
      await phone.locator(`button.vote.${choice}`).click();
      await phone.locator('button.guess.agree').click();
    }
    await waitText(host, 'Agree');
    await waitText(phones[2]!, 'You earned');
    if (round === 1) await capture(host, '03-oven-christmas-host-reveal');
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
    if (round === 1) {
      const score = await phones[2]!.locator('.your-score').textContent();
      check(score?.includes('100') ?? false, 'Carla voted against the room, called it, and has 100 after round 1');
    }
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');
  await waitText(phones[0]!, 'Waiting for the host to start');
  const classicTotal = await phones[0]!.locator('.your-score').textContent();
  check(classicTotal?.includes('500') ?? false, 'after five classic rounds Ana has 500 (5 x majority +100)');

  // A delayed Start from the first game must not start a second game from the town.
  await host.evaluate(() => {
    const form = document.createElement('form');
    form.setAttribute('ws-send', '');
    form.innerHTML = '<input type="hidden" name="t" value="start_game"><input type="hidden" name="id" value="hot-takes"><input type="hidden" name="mode" value="classic"><input type="hidden" name="game" value="0">';
    document.getElementById('room')!.appendChild(form);
    (window as unknown as { htmx: { process: (el: Element) => void } }).htmx.process(form);
    form.requestSubmit();
    setTimeout(() => form.remove(), 500);
  });
  await host.waitForFunction(() => (document.querySelector('#toast-error')?.textContent ?? '').includes('earlier game'));
  check((await host.locator('#stage').textContent())?.includes('Walk the town') ?? false, 'a delayed start from the first game is refused');

  // Split Decision, six rounds (two authored rounds each, all ties).
  await host.evaluate(() => document.getElementById('host-more')?.setAttribute('open', ''));
  await host.getByLabel('Room theme').selectOption('oven');
  await host.locator('#stage[data-room-theme="oven"]').waitFor({ state: 'attached' });
  await hostClick(host, 'Start Split Decision');
  await waitText(host, 'Lobby');
  await hostClick(host, 'Start round 1');
  for (let round = 1; round <= 6; round++) {
    const author = (round - 1) % 3;
    const authorPhone = phones[author]!;
    if (round > 1) {
      await hostClick(host, `Next take (${round} of 6)`);
    }
    await authorPhone.locator('textarea[name="text"]').waitFor({ timeout: 60_000 });
    if (round === 1) await capture(authorPhone, '04-oven-split-decision-writer');
    await authorPhone.locator('textarea[name="text"]').fill(`Take ${round}: tabs over spaces.`);
    await authorPhone.locator('.take-form button').click();
    await waitText(authorPhone, 'sit this vote out');
    const voters = [0, 1, 2].filter((i) => i !== author);
    await phones[voters[0]!]!.locator('button.vote.agree').click();
    await phones[voters[1]!]!.locator('button.vote.disagree').click();
    for (const i of voters) await phones[i]!.locator('button.guess.agree').click();
    await waitText(host, 'DEAD EVEN');
    await waitText(authorPhone, 'Your take scored +300');
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
    if (round === 3) {
      await phones[1]!.reload({ waitUntil: 'load' });
      await waitText(phones[1]!, 'Scores');
      const score = await phones[1]!.locator('.your-score').textContent();
      check(score?.includes('800') ?? false, 'Ben refreshed mid-game and kept the score');
    }
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');
  await waitText(phones[0]!, 'Waiting for the host to start');
  const splitTotal = await phones[0]!.locator('.your-score').textContent();
  check(splitTotal?.includes('1100') ?? false, 'Split Decision added 600: author 300 twice, and a dead even room pays no guess');
  check(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  console.log(`E2E game passed: room ${code}`);
} finally {
  await browser?.close().catch(() => {});
  stopServer();
}
