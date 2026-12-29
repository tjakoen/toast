// Browser session check for M7: a host screen and two phones run the whole town loop. They join
// with a picked toast, walk, emote, jump into a building's circle, vote, play the winning game
// to its end and land back in town. Starts wrangler dev itself.
//
//   bun run e2e:town
//
// The pages load htmx and the ws extension from the bundled /vendor files, so this needs no network.

import { spawn } from 'node:child_process';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8792);
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.env.TOAST_SCREENSHOTS;
const people: [string, string][] = [['Ana', 'toast-strawberry.beanie'], ['Ben', 'toast-avocado.chef'], ['Cy', 'toast-chocolate']];

await requireFreePort(PORT);
const server = spawn('bunx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], {
  cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));
const stopServer = () => { try { process.kill(-server.pid!, 'SIGTERM'); } catch {} };

function check(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
  console.log(`ok ${message}`);
}
async function shot(page: Page, name: string) {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
}
async function ready() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    try { if ((await fetch(`${BASE}/host.html`)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`wrangler dev did not start:\n${serverLog.slice(-2000)}`);
}

/** wrangler dev serves 100 sprites slowly, so the pages share one fetched copy, as a browser cache would. */
const art = new Map<string, { body: Buffer; type: string }>();
async function share(ctx: BrowserContext) {
  ctx.setDefaultTimeout(240_000); // a cold wrangler dev is slow; the pages themselves are quick
  await ctx.route(/\/(art|town|styles|rooms)\//, async (route) => {
    const url = route.request().url();
    let hit = art.get(url);
    if (!hit) {
      const res = await route.fetch();
      hit = { body: await res.body(), type: res.headers()['content-type'] ?? '' };
      if (res.status() === 200) art.set(url, hit);
    }
    await route.fulfill({ status: 200, body: hit.body, contentType: hit.type });
  });
}

/** Fetch the town's art once, four at a time, so the pages do not stampede a cold dev server. */
async function warm() {
  const used: string[] = JSON.parse(await Bun.file(new URL('../assets/art/used-in-town.json', import.meta.url).pathname).text());
  const urls = [...used.map((n) => `/art/${n}.webp`), '/town/town-scene', '/town/town.js'];
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < urls.length) {
      const path = urls[next++]!;
      const res = await fetch(BASE + path);
      if (res.status === 200) art.set(BASE + path, { body: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') ?? '' });
    }
  }));
  console.log(`ok warmed ${art.size} files`);
}

/** Toasts the town page has drawn, read out of its shadow root. */
const townCount = (page: Page) => page.evaluate(() => document.getElementById('town')?.shadowRoot?.querySelectorAll('.pm').length ?? 0);
const toastPos = (page: Page, name: string) => page.evaluate((n) => {
  for (const el of document.getElementById('town')?.shadowRoot?.querySelectorAll('.pm') ?? []) {
    const tag = el.querySelector('.nt')?.textContent ?? '';
    if (tag === n || tag === `You · ${n}`) return { x: parseFloat((el as HTMLElement).style.left), y: parseFloat((el as HTMLElement).style.top) };
  }
  return null;
}, name);
/** Hold a key on a phone until the host sees the toast satisfy `done`, however slow the frames are. */
async function hold(phone: Page, key: string, host: Page, name: string, done: (p: { x: number; y: number }) => boolean, ms = 60_000) {
  await phone.keyboard.down(key);
  const end = Date.now() + ms;
  let pos = (await toastPos(host, name))!;
  while (Date.now() < end && !done(pos)) {
    await host.waitForTimeout(250);
    pos = (await toastPos(host, name))!;
  }
  await phone.keyboard.up(key);
  return pos;
}
const inTown = (page: Page) => page.evaluate(() => document.body.classList.contains('in-town'));

try {
  await ready();
  await warm();
  const browser = await chromium.launch();
  const errors: string[] = [];
  const watch = (page: Page, who: string) => {
    page.on('pageerror', (e) => errors.push(`${who}: ${e}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`${who}: ${m.text()}`); });
  };

  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 810 } });
  await share(hostCtx);
  const host = await hostCtx.newPage();
  watch(host, 'host');
  await host.goto(`${BASE}/host.html`, { waitUntil: 'domcontentloaded' });
  await host.click('#create-room');
  await host.waitForURL(/code=/, { waitUntil: 'commit' });
  await host.waitForLoadState('domcontentloaded');
  const code = new URL(host.url()).searchParams.get('code')!;
  await host.waitForFunction(() => document.body.classList.contains('in-town'));
  await host.waitForFunction(() => document.getElementById('town')?.shadowRoot?.querySelector('.stage.ready'), null, { timeout: 240_000 });
  check(true, `host opened room ${code} and the town loaded`);

  const phones: Page[] = [];
  for (const [name, avatar] of people) {
    const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await share(phoneCtx);
    const phone = await phoneCtx.newPage();
    watch(phone, name);
    await phone.addInitScript((a) => localStorage.setItem('toast:avatar', a), avatar);
    await phone.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'domcontentloaded' });
    await phone.waitForFunction(() => document.querySelectorAll('#picker .bases button').length > 0, null, { timeout: 240_000 });
    await phone.fill('#player-name', name);
    if (name === 'Ben') {
      await shot(phone, 'town-picker');
    }
    await phone.click('#join-form button[type=submit]');
    // wrangler dev serves assets slowly; let each phone finish loading so the next page is not queued behind its art.
    await phone.waitForFunction(() => document.getElementById('town')?.shadowRoot?.querySelector('.stage.ready'), null, { timeout: 240_000 });
    phones.push(phone);
  }
  await host.waitForFunction((n) => (document.getElementById('town')?.shadowRoot?.querySelectorAll('.pm').length ?? 0) >= n, people.length + 0, { timeout: 30_000 });
  check((await townCount(host)) >= people.length, 'the host town shows every joined toast');
  const saved = await phones[0]!.evaluate(() => ({ avatar: localStorage.getItem('toast:avatar'), name: localStorage.getItem('toast:name') }));
  check(saved.avatar === 'toast-strawberry.beanie' && saved.name === 'Ana', 'the phone remembers the name and the picked toast');

  // A phone walks: hold the right arrow and the host sees the toast move east.
  const [ana, ben] = phones as [Page, Page, Page];
  await ana.waitForFunction(() => document.body.classList.contains('in-town'), null, { timeout: 30_000 });
  await ana.waitForTimeout(3200); // the camera swoop
  // The first visit opens the How to play card after the swoop; close it before walking.
  await ana.waitForFunction(() => {
    const help = document.getElementById('town')?.shadowRoot?.querySelector('.sheet.help');
    return !!help && !(help as HTMLElement).hidden;
  }, null, { timeout: 8000 }).catch(() => {});
  await ana.evaluate(() => {
    const root = document.getElementById('town')!.shadowRoot!;
    const help = root.querySelector('.sheet.help') as HTMLElement | null;
    if (help && !help.hidden) (root.querySelector('.sheet.help .card .x') as HTMLElement).click();
  });
  await shot(ana, 'town-phone-start');
  const before = (await toastPos(host, 'Ana'))!;
  const after = await hold(ana, 'ArrowRight', host, 'Ana', (p) => p.x > before.x + 150);
  check(after.x > before.x + 150, `walking right moved Ana east on the host (${Math.round(before.x)} to ${Math.round(after.x)})`);
  await shot(ana, 'town-phone-walk');

  // A wall stops her: walk north into the fountain from the plaza spawn.
  await hold(ana, 'ArrowLeft', host, 'Ana', (p) => p.x < 1150 && p.x > 1030);
  const north = await hold(ana, 'ArrowUp', host, 'Ana', (p) => p.y < 800, 15_000);
  check(north.y > 826, `the fountain stops a toast walking north (it halted at ${Math.round(north.x)}, ${Math.round(north.y)})`);

  // An emote reaches the host.
  await ben.waitForFunction(() => document.body.classList.contains('in-town'));
  await ben.locator('.ui.btns, [data-emote="wave"]').first().waitFor({ state: 'attached' }).catch(() => {});
  await ben.evaluate(() => (document.getElementById('town')!.shadowRoot!.querySelector('[data-emote="wave"]') as HTMLElement).click());
  await host.waitForFunction(() => !!document.getElementById('town')?.shadowRoot?.querySelector('.emo'), null, { timeout: 5_000 });
  check(true, 'a wave bubble shows over the toast on the host');
  await shot(host, 'town-host-emote');

  // Everyone jumps to The Oven from the town map. The host starts a 15 second vote.
  for (const p of phones) {
    await p.evaluate(() => (document.getElementById('town')!.shadowRoot!.querySelector('.mini') as HTMLElement).click());
    await p.evaluate(() => (document.getElementById('town')!.shadowRoot!.querySelector('.sheet .row:not([disabled])') as HTMLElement).click());
  }
  await host.waitForFunction(() => /Hot Takes|Oven/.test(document.getElementById('town')?.shadowRoot?.querySelector('.lead-text')?.textContent ?? '') && /3 of 3/.test(document.getElementById('town')?.shadowRoot?.querySelector('.lead-text')?.textContent ?? ''), null, { timeout: 10_000 });
  check(true, 'the host ribbon says The Oven leads, 3 of 3');
  await host.selectOption('select[name=seconds]', '15');
  const doorP = shots ? host.evaluate(() => new Promise<string[]>((done) => {
    const log: string[] = [], t0 = performance.now();
    const at = (m: string) => log.push(`${Math.round(performance.now() - t0)}ms ${m}`);
    const root = document.getElementById('town')?.shadowRoot;
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if ((n as HTMLElement).className === 'banner') at('banner shown'); }).observe(root ?? document, { childList: true, subtree: true });
    new MutationObserver(() => { at(`body in-town=${document.body.classList.contains('in-town')} doorfade=${document.getElementById('doorfade')?.className ?? 'none'}`); }).observe(document.body, { attributes: true, childList: true, subtree: false });
    const cam = root?.querySelector('.cam') as HTMLElement | null;
    const iv = setInterval(() => { if (cam) at(`zoom ${cam.style.getPropertyValue('--zoom')}`); }, 250);
    setTimeout(() => { clearInterval(iv); done(log); }, 40000);
  })) : null;
  await host.click('#stage button:has-text("Start the vote")');
  await host.waitForFunction(() => /0:1\d|0:0\d/.test(document.getElementById('town')?.shadowRoot?.querySelector('.clock .t')?.textContent ?? ''), null, { timeout: 5_000 });
  check(true, 'the vote clock counts down on the host');
  await shot(host, 'town-host-vote');
  await shot(ben, 'town-phone-vote');

  // The clock runs out: the winning game starts and the panels take over. With screenshots on, film
  // the camera gliding through the door.
  await host.waitForFunction(() => !document.body.classList.contains('in-town'), null, { timeout: 30_000 });
  check(!(await inTown(host)), 'when the clock ran out the town gave way to the game');
  if (shots && doorP) { await host.waitForTimeout(1500); console.log((await doorP).join('\n')); }
  await host.waitForFunction(() => /Hot Takes/.test(document.querySelector('#stage')?.textContent ?? ''), null, { timeout: 5_000 });

  // The arena runs under the game: both toasts are in it, a phone runs, and a punch dazes the other toast.
  await host.waitForFunction(() => document.querySelectorAll('.rk-floor .ap').length >= 2, null, { timeout: 15_000 });
  check(true, 'the arena shows both toasts under the game');
  await host.waitForFunction(() => [...document.querySelectorAll('.rk-scene img')].every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0), null, { timeout: 120_000 });
  check(true, 'the room painted: backdrop, wall, board and furniture are all loaded');
  const arenaX = (page: Page, name: string) => page.evaluate((n) => {
    for (const el of document.querySelectorAll('.rk-floor .ap')) if ((el.querySelector('.nt') as HTMLElement).textContent!.startsWith(n)) return parseFloat(/translate\(([-\d.]+)px/.exec((el as HTMLElement).style.transform)![1]!);
    return -1;
  }, name);
  const ax0 = await arenaX(host, 'Ana');
  await ana.keyboard.down('d');
  for (let i = 0; i < 60 && (await arenaX(host, 'Ana')) < ax0 + 120 && ax0 < 880; i++) await host.waitForTimeout(250);
  await ana.keyboard.up('d');
  check((await arenaX(host, 'Ana')) > ax0 + 100 || ax0 >= 880, 'D runs Ana across the arena');
  await shot(host, 'town-host-arena');
  await shot(ana, 'town-phone-arena');
  await shot(host, 'town-host-game');

  // Play the game out and land back in town.
  for (let i = 0; i < 60 && !(await inTown(host)); i++) {
    for (const label of ['Start round 1', 'Open voting', 'Reveal result', 'Show scores', 'Back to town']) {
      const b = host.locator('#stage button', { hasText: label }).first();
      if (await b.count()) { await b.click({ timeout: 3000 }).catch(() => {}); break; }
    }
    const next = host.locator('#stage button', { hasText: /Next take/ }).first();
    if (await next.count()) await next.click({ timeout: 3000 }).catch(() => {});
    for (const p of phones) {
      const agree = p.locator('#stage .vote.agree').first();
      if (await agree.count()) await agree.click({ timeout: 3000 }).catch(() => {});
      const guess = p.locator('#stage .guess.agree').first();
      if (await guess.count()) await guess.click({ timeout: 3000 }).catch(() => {});
    }
    await host.waitForTimeout(250);
  }
  await host.waitForFunction(() => document.body.classList.contains('in-town'), null, { timeout: 15_000 });
  check(await inTown(host), 'after the last round everyone is back in town');
  await host.waitForFunction((n) => (document.getElementById('town')?.shadowRoot?.querySelectorAll('.pm').length ?? 0) >= n, people.length, { timeout: 10_000 });
  const back = (await toastPos(host, 'Ben'))!;
  check(Math.abs(back.x - 1100) < 120 && back.y > 1030 && back.y < 1130, `Ben was put back on the plaza (${Math.round(back.x)}, ${Math.round(back.y)})`);
  await shot(host, 'town-host-back');
  await shot(ben, 'town-phone-back');

  // The host presents the session podium; phones must see it instead of the town covering it.
  const podium = host.locator('#stage button', { hasText: 'Show the podium' }).first();
  if (await podium.count()) {
    await podium.click();
    await host.waitForFunction(() => /Tonight's podium/i.test(document.getElementById('stage')?.textContent ?? ''), null, { timeout: 10_000 });
    await ana.waitForFunction(() => {
      const stage = document.getElementById('stage');
      return !!stage && !document.body.classList.contains('in-town') && getComputedStyle(stage).display !== 'none' && /Tonight's podium/i.test(stage.textContent ?? '') && stage.getBoundingClientRect().height > 0;
    }, null, { timeout: 10_000 });
    check(true, 'the phone shows the session podium while the host presents it');
    await shot(host, 'town-host-podium');
    await shot(ana, 'town-phone-podium');
  }

  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await browser.close();
  console.log(`E2E town passed: room ${code}`);
} finally {
  stopServer();
}
