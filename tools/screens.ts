// Takes a screenshot of every screen a player or a host sees, and checks each one as it goes:
// nothing scrolls sideways, nothing logs an error, and the screen says what it should. The
// shots and a findings list land in artifacts/runs/<date>-status/.
//
//   bun run screens

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8793);
const BASE = process.env.TOAST_URL ?? `http://127.0.0.1:${PORT}`;
const DATE = new Date().toISOString().slice(0, 10);
const OUT = process.env.OUT ?? `artifacts/runs/${DATE}-status`;
mkdirSync(OUT, { recursive: true });

if (!process.env.TOAST_URL) await requireFreePort(PORT);
const server = process.env.TOAST_URL ? null : spawn('bun', ['x', 'wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore', detached: true });
const stop = () => { if (server?.pid) try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone */ } };

const findings: Array<{ screen: string; problem: string }> = [];
const shots: string[] = [];
const errors: string[] = [];

async function ready() {
  const end = Date.now() + 120_000;
  while (Date.now() < end) { try { if ((await fetch(`${BASE}/host.html`)).ok) return; } catch { /* wait */ } await new Promise((r) => setTimeout(r, 300)); }
  throw new Error('server did not start');
}

async function snap(page: Page, name: string, expectText?: string) {
  // The host holds an answer back for a short build; photograph it once it has shown.
  await page.waitForFunction(() => !document.body.dataset.building);
  await page.waitForFunction(() => !document.body.classList.contains('room-loading'));
  await page.waitForTimeout(700);
  const scrollsSideways = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
  if (scrollsSideways) findings.push({ screen: name, problem: `scrolls sideways (page is ${document.documentElement ? '' : ''}wider than the screen)` });
  if (expectText) {
    const body = await page.evaluate(() => document.body.innerText);
    if (!body.includes(expectText)) findings.push({ screen: name, problem: `does not say "${expectText}"` });
  }
  await page.screenshot({ path: `${OUT}/${name}.png` });
  shots.push(name);
  console.log(`shot ${name}`);
}

const watch = (page: Page, label: string) => {
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${label}: ${m.text()}`); });
};
const hostClick = async (p: Page, text: string) => {
  await p.evaluate(() => document.getElementById('host-more')?.setAttribute('open', '')); // game buttons sit in the fold
  await p.locator('#stage button', { hasText: text }).first().click({ timeout: 30_000 });
};
const waitText = (p: Page, t: string) => p.waitForFunction((x) => (document.querySelector('#stage')?.textContent ?? '').includes(x), t, { timeout: 60_000 });
const closeHelp = (p: Page) => p.evaluate(() => {
  const root = document.getElementById('town')?.shadowRoot;
  const help = root?.querySelector('.sheet.help') as HTMLElement | null;
  if (help && !help.hidden) (help.querySelector('.card .x') as HTMLElement | null)?.click();
});

let browser;
try {
  await ready();
  browser = await chromium.launch();
  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 810 } });
  const host = await hostCtx.newPage();
  host.setDefaultTimeout(150_000);
  watch(host, 'host');

  const landing = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  watch(landing, 'landing');
  await landing.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await snap(landing, '01-landing');
  const landingLook = landing.locator('.toast-appearance select');
  await landingLook.waitFor();
  await landingLook.selectOption('dark');
  await snap(landing, '01b-landing-dark');
  await landingLook.selectOption('light');
  await snap(landing, '01c-landing-light');
  await landingLook.selectOption('system');

  const avatar = await (await browser.newContext({ viewport: { width: 1100, height: 800 } })).newPage();
  watch(avatar, 'avatar');
  await avatar.goto(`${BASE}/avatar.html`, { waitUntil: 'domcontentloaded' });
  await snap(avatar, '02-avatar-builder');
  // The builder must save the pick and hand off to the phone join page.
  await avatar.locator('#grid button[aria-label="Strawberry jam"]').click();
  await avatar.locator('.go').click();
  await avatar.waitForURL(/\/play(?:\.html)?(?:$|[?#])/, { timeout: 15_000 }).catch(() => {});
  const savedAvatar = await avatar.evaluate(() => localStorage.getItem('toast:avatar'));
  if (!new URL(avatar.url()).pathname.startsWith('/play') || savedAvatar !== 'toast-strawberry.chef') {
    findings.push({ screen: 'avatar builder', problem: `Looks good did not save/navigate (url ${avatar.url()}, avatar ${savedAvatar})` });
  }

  await host.goto(`${BASE}/host.html`, { waitUntil: 'domcontentloaded' });
  await snap(host, '03-host-start');
  await host.locator('#create-room').click();
  await host.waitForURL(/code=/, { waitUntil: 'commit' });
  const code = new URL(host.url()).searchParams.get('code')!;

  const phones: Page[] = [];
  const sizes = [{ width: 390, height: 844 }, { width: 360, height: 740 }, { width: 414, height: 896 }];
  for (const [i, name] of ['Ana', 'Ben', 'Cy'].entries()) {
    const ctx = await browser.newContext({ viewport: sizes[i]!, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    p.setDefaultTimeout(150_000);
    watch(p, name);
    await p.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'domcontentloaded' });
    await p.locator('#player-name').waitFor();
    if (i === 0) await snap(p, '04-phone-join');
    await p.locator('#player-name').fill(name);
    await p.locator('#join-form button[type=submit]').click();
    await p.waitForFunction(() => document.body.classList.contains('in-town'), null, { timeout: 60_000 });
    phones.push(p);
  }
  await waitText(host, '3 in town');
  await host.waitForTimeout(6000);
  await snap(host, '05-host-town', 'Walk the town');
  await snap(phones[0]!, '06-phone-town');
  await snap(phones[1]!, '07-phone-town-small');
  // A phone turned sideways keeps the town controls on screen.
  await closeHelp(phones[2]!);
  await phones[2]!.setViewportSize({ width: 844, height: 390 });
  await phones[2]!.waitForTimeout(1200);
  await snap(phones[2]!, '07b-phone-town-landscape');
  await phones[2]!.setViewportSize({ width: 414, height: 896 });
  // My toast opens the shared modal on a seated phone and Cancel puts it away.
  await closeHelp(phones[1]!);
  await phones[1]!.evaluate(() => (document.getElementById('town')!.shadowRoot!.querySelector('button.me') as HTMLElement).click());
  await phones[1]!.locator('#join-form').waitFor({ state: 'visible' });
  await snap(phones[1]!, '07c-phone-toast-editor');
  await phones[1]!.locator('#look-cancel').click();
  await phones[1]!.waitForFunction(() => !document.body.classList.contains('customizing'));
  // The town's own Settings plaque holds Appearance and Sound; no plain control floats over the town.
  await closeHelp(phones[0]!);
  await phones[0]!.locator('#town .setbtn').click();
  await phones[0]!.locator('#town .sheet.settings').waitFor({ state: 'visible' });
  await snap(phones[0]!, '07d-phone-town-settings');
  await phones[0]!.locator('#town .sheet.settings .x').click();
  await host.locator('#town .setbtn').click();
  await host.locator('#town .sheet.settings').waitFor({ state: 'visible' });
  await snap(host, '05b-host-town-settings');
  await host.locator('#town .sheet.settings .x').click();

  for (const theme of ['valentines', 'easter', 'halloween', 'christmas']) {
    await host.evaluate(() => document.getElementById('host-more')?.setAttribute('open', ''));
    await host.getByLabel('Room theme').selectOption(theme);
    await host.waitForTimeout(3500);
    await snap(host, `08-host-town-${theme}`);
    if (theme === 'christmas') await snap(phones[0]!, '09-phone-town-christmas');
    if (theme === 'valentines') await snap(phones[0]!, '09-phone-town-valentines');
  }
  await host.evaluate(() => document.getElementById('host-more')?.setAttribute('open', ''));
  await host.getByLabel('Room theme').selectOption(process.env.THEME ?? 'oven');
  await host.waitForTimeout(1500);

  for (const [w, h, n] of [[1024, 768, 'tablet-landscape'], [768, 1024, 'tablet-portrait'], [1920, 800, 'ultrawide']] as const) {
    await host.setViewportSize({ width: w, height: h });
    await host.waitForTimeout(1500);
    await snap(host, `10-host-town-${n}`);
  }
  await host.setViewportSize({ width: 1440, height: 810 });

  await host.locator('.vote-open select').selectOption('45').catch(() => {});
  await host.locator('.vote-open button[type=submit]').first().click().catch(() => {});
  await host.waitForTimeout(2000);
  await snap(host, '11-host-town-vote-open');

  await hostClick(host, 'Start Hot Takes');
  await waitText(host, 'Lobby');
  // The screens include a full answer phase, so the last answer must not reveal it.
  await host.locator('#stage form[aria-label="Auto reveal"] select').selectOption('0');
  await host.waitForFunction(() => !document.body.classList.contains('in-town'));
  await snap(host, '12-host-game-lobby', 'Lobby');
  await snap(phones[0]!, '13-phone-game-lobby');
  await host.evaluate(() => (window as unknown as { ToastAppearance: { set: (m: string) => void } }).ToastAppearance.set('dark'));
  await snap(host, '12b-host-game-lobby-dark');
  await host.evaluate(() => (window as unknown as { ToastAppearance: { set: (m: string) => void } }).ToastAppearance.set('system'));
  await hostClick(host, 'Start round 1');
  await waitText(host, 'The take');
  await snap(host, '14-host-game-prompt', 'The take');
  await hostClick(host, 'Open voting');
  await Promise.all(phones.map((p) => p.locator('button.vote.agree').waitFor()));
  await snap(phones[0]!, '15-phone-vote');
  await phones[0]!.evaluate(() => { document.documentElement.dataset.colorScheme = 'dark'; });
  await snap(phones[0]!, '15b-phone-vote-dark');
  await phones[0]!.evaluate(() => { delete document.documentElement.dataset.colorScheme; });
  await snap(host, '16-host-voting');
  await phones[0]!.locator('button.vote.agree').click();
  await phones[1]!.locator('button.vote.agree').click();
  await phones[2]!.locator('button.vote.disagree').click();
  for (const p of phones.slice(0, 3)) await p.locator('button.guess.agree').click();
  await waitText(host, '3 of 3 voted');
  await hostClick(host, 'Reveal result');
  await waitText(host, 'Agree');
  await snap(host, '17-host-reveal');
  await snap(phones[2]!, '18-phone-reveal-minority');
  await hostClick(host, 'Show scores');
  await waitText(host, 'Scores');
  await snap(host, '19-host-scores');
  await snap(phones[0]!, '20-phone-scores');
  // The arena under the game: run, jump and punch.
  await phones[0]!.keyboard.down('d');
  await phones[0]!.waitForTimeout(900);
  await phones[0]!.keyboard.up('d');
  await phones[0]!.keyboard.press('f');
  await snap(phones[0]!, '21-phone-arena-moving');
  await snap(host, '22-host-arena');

  // Finish the Hot Takes game and tour the Trivia screens in the same room.
  for (let round = 2; round <= 5; round++) {
    await hostClick(host, `Next take (${round} of 5)`);
    await waitText(host, 'The take');
    await hostClick(host, 'Open voting');
    await Promise.all(phones.map((p) => p.locator('button.vote.agree').waitFor()));
    await Promise.all(phones.map((p) => p.locator('button.vote.agree').click()));
    await Promise.all(phones.map((p) => p.locator('button.guess.agree').click()));
    await waitText(host, '3 of 3 voted');
    await hostClick(host, 'Reveal result');
    await waitText(host, 'Agree');
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');
  await hostClick(host, 'Start Trivia');
  await waitText(host, 'Lobby');
  await host.waitForFunction(() => !document.body.classList.contains('in-town'));
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  await snap(host, '23-host-trivia-lobby', 'Lobby');
  await snap(phones[0]!, '24-phone-trivia-lobby');
  await hostClick(host, 'Start round 1');
  await waitText(host, 'Open answers');
  await snap(host, '25-host-trivia-question', 'Open answers');
  await hostClick(host, 'Open answers');
  await Promise.all(phones.map((p) => p.locator('button.answer-choice').first().waitFor()));
  await snap(phones[0]!, '26-phone-trivia-answer');
  await snap(host, '27-host-trivia-voting');
  await Promise.all(phones.map((p) => p.locator('button.answer-choice').first().click()));
  await waitText(host, '3 of 3 answered');
  await hostClick(host, 'Reveal answer');
  await host.locator('#stage .trivia-answers li.correct').waitFor();
  await snap(host, '28-host-trivia-reveal');
  await snap(phones[0]!, '29-phone-trivia-reveal');
  await hostClick(host, 'Show scores');
  await waitText(host, 'Scores');
  await snap(host, '30-host-trivia-scores');
  for (let round = 2; round <= 3; round++) {
    await hostClick(host, `Next question (${round} of 3)`);
    await waitText(host, 'Open answers');
    await hostClick(host, 'Open answers');
    await Promise.all(phones.map((p) => p.locator('button.answer-choice').first().waitFor()));
    await Promise.all(phones.map((p) => p.locator('button.answer-choice').first().click()));
    await waitText(host, '3 of 3 answered');
    await hostClick(host, 'Reveal answer');
    await host.locator('#stage .trivia-answers li.correct').waitFor();
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');

  // Estimate It screens in the same room.
  await hostClick(host, 'Start Estimate It');
  await waitText(host, 'Lobby');
  await host.waitForFunction(() => !document.body.classList.contains('in-town'));
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  await snap(host, '31-host-estimate-lobby', 'Lobby');
  await snap(phones[0]!, '32-phone-estimate-lobby');
  await hostClick(host, 'Start round 1');
  await waitText(host, 'Open estimates');
  await snap(host, '33-host-estimate-question', 'Open estimates');
  await hostClick(host, 'Open estimates');
  for (const [i, p] of phones.entries()) {
    const input = p.locator('#stage input[name="value"]');
    await input.waitFor();
    await input.fill(String(100 + i * 100));
  }
  await snap(phones[0]!, '34-phone-estimate-guess');
  await Promise.all(phones.map((p) => p.locator('#stage .estimate-form button').click()));
  await waitText(host, '3 of 3 estimated');
  await snap(host, '35-host-estimate-guessing');
  await hostClick(host, 'Reveal estimates');
  await host.locator('#stage .estimate-list li').first().waitFor();
  await snap(host, '36-host-estimate-reveal');
  await snap(phones[0]!, '37-phone-estimate-reveal');
  await hostClick(host, 'Show scores');
  await waitText(host, 'Scores');
  await snap(host, '38-host-estimate-scores');
  for (let round = 2; round <= 3; round++) {
    await hostClick(host, `Next question (${round} of 3)`);
    await waitText(host, 'Open estimates');
    await hostClick(host, 'Open estimates');
    for (const [i, p] of phones.entries()) {
      const input = p.locator('#stage input[name="value"]');
      await input.waitFor();
      await input.fill(String(100 + i * 100));
    }
    await Promise.all(phones.map((p) => p.locator('#stage .estimate-form button').click()));
    await waitText(host, '3 of 3 estimated');
    await hostClick(host, 'Reveal estimates');
    await host.locator('#stage .estimate-list li').first().waitFor();
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');

  // A fourth phone joins in town for Category Clash, which needs four players.
  const dee = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  dee.setDefaultTimeout(150_000);
  watch(dee, 'Dee');
  await dee.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'domcontentloaded' });
  await dee.locator('#player-name').waitFor();
  await dee.locator('#player-name').fill('Dee');
  await dee.locator('#join-form button[type=submit]').click();
  await dee.waitForFunction(() => document.body.classList.contains('in-town'), null, { timeout: 60_000 });
  phones.push(dee);
  await waitText(host, '4 in town');

  // Category Clash screens in the Town Hall.
  await hostClick(host, 'Start Category Clash');
  await waitText(host, 'Lobby');
  await host.waitForFunction(() => !document.body.classList.contains('in-town'));
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  await snap(host, '39-host-clash-lobby', 'Lobby');
  await snap(phones[0]!, '40-phone-clash-lobby');
  await hostClick(host, 'Start clue 1');
  await waitText(host, 'Open answers');
  await snap(host, '41-host-clash-question', 'Open answers');
  await hostClick(host, 'Open answers');
  for (const [round, answers] of [[1, ['S3', 's3', 'wrong', 'Amazon S3']], [2, ['git switch -c', 'git checkout -b', 'nope', 'nope']], [3, ['404', '500', '404', 'nope']]] as const) {
    if (round > 1) {
      await hostClick(host, `Next clue (${round} of 3)`);
      if (round === 3) {
        await waitText(host, 'have bet');
        await snap(phones[0]!, '43-phone-clash-wager');
        for (const p of phones) await p.locator('#stage .take-form button').click();
        await waitText(host, '4 of 4 have bet');
        await hostClick(host, 'Show the clue');
      } else {
        await waitText(host, 'Open answers');
        await hostClick(host, 'Open answers');
      }
    }
    await Promise.all(phones.map((p) => p.locator('#stage input[name="text"]').waitFor()));
    for (const [i, p] of phones.entries()) {
      await p.locator('#stage input[name="text"]').fill(answers[i]!);
      await p.locator('#stage .clash-answer-form button').click();
    }
    await waitText(host, '4 of 4 answered');
    if (round === 1) await snap(host, '42-host-clash-answering');
    await hostClick(host, 'Reveal answers');
    await waitText(host, 'Answer:');
    if (round === 3) {
      await snap(host, '44-host-clash-reveal', 'Answer:');
      await snap(phones[0]!, '45-phone-clash-reveal');
    }
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  await snap(host, '46-host-clash-scores', 'Scores');
  await snap(phones[0]!, '47-phone-clash-scores');
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');

  // Name That Stack Trace screens in the Library.
  await hostClick(host, 'Start Name That Stack Trace');
  await waitText(host, 'Lobby');
  await host.waitForFunction(() => !document.body.classList.contains('in-town'));
  await host.locator('#stage select[name="rounds"]').selectOption('3');
  await host.waitForFunction(() => !!document.querySelector('#stage option[value="3"][selected]'));
  await snap(host, '48-host-stack-lobby', 'Lobby');
  await snap(phones[0]!, '49-phone-stack-lobby');
  await hostClick(host, 'Start trace 1');
  await waitText(host, 'Open answers');
  await snap(host, '50-host-stack-question', 'Open answers');
  await hostClick(host, 'Open answers');
  await Promise.all(phones.map((p) => p.locator('#stage button.answer-choice').first().waitFor()));
  await phones[0]!.locator('#stage button.answer-choice').first().click();
  await snap(host, '51-host-stack-answering');
  await snap(phones[0]!, '52-phone-stack-answer');
  await Promise.all(phones.slice(1).map((p) => p.locator('#stage button.answer-choice').first().click()));
  await waitText(host, '4 of 4 answered');
  await hostClick(host, 'Reveal answer');
  await host.locator('#stage .trivia-answers li.correct').waitFor();
  await snap(host, '53-host-stack-reveal', 'Correct answer:');
  await snap(phones[0]!, '54-phone-stack-reveal');
  await hostClick(host, 'Show scores');
  await waitText(host, 'Scores');
  await snap(host, '55-host-stack-scores', 'Scores');
  for (let round = 2; round <= 3; round++) {
    await hostClick(host, `Next trace (${round} of 3)`);
    await waitText(host, 'Open answers');
    await hostClick(host, 'Open answers');
    await Promise.all(phones.map((p) => p.locator('#stage button.answer-choice').first().waitFor()));
    for (const p of phones) await p.locator('#stage button.answer-choice').first().click();
    await waitText(host, '4 of 4 answered');
    await hostClick(host, 'Reveal answer');
    await host.locator('#stage .trivia-answers li.correct').waitFor();
    await hostClick(host, 'Show scores');
    await waitText(host, 'Scores');
  }
  await hostClick(host, 'Back to town');
  await waitText(host, 'Walk the town');

  if (errors.length) for (const e of [...new Set(errors)]) findings.push({ screen: 'console', problem: e });
  writeFileSync(`${OUT}/findings.json`, JSON.stringify({ code, shots, findings }, null, 2) + '\n');
  console.log(`\n${shots.length} screens, ${findings.length} findings`);
  for (const f of findings) console.log(`  ${f.screen}: ${f.problem}`);
  if (findings.length) process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
  stop();
}
