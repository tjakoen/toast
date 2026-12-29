// Browser check for the host handover dialogs: the host screen leaves, phones vote on a new
// host in the shared modal, and the winner sees the "new host" promo. Starts wrangler dev itself.
//
//   bun run e2e:handover

import { spawn } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8796);
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.env.TOAST_SCREENSHOTS;

await requireFreePort(PORT);
const server = spawn('bunx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'HOST_GRACE_MS:600'], {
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
async function modalFits(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const card = document.querySelector(`${sel} .tm-card`) as HTMLElement | null;
    if (!card) return false;
    const r = card.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1;
  }, selector);
}

let browser;
try {
  await ready();
  browser = await chromium.launch();
  const errors: string[] = [];
  const watch = (page: Page, who: string) => {
    page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`${who}: ${m.text()}`); });
  };

  const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const host = await hostCtx.newPage();
  host.setDefaultTimeout(150_000);
  watch(host, 'host');
  await host.goto(`${BASE}/host.html`, { waitUntil: 'domcontentloaded' });
  await host.locator('#create-room').click();
  await host.waitForURL(/code=/);
  const code = new URL(host.url()).searchParams.get('code')!;
  await host.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('Walk the town'));
  check(true, `host opened room ${code}`);

  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    p.setDefaultTimeout(150_000);
    watch(p, name);
    await p.goto(`${BASE}/play.html?code=${code}`, { waitUntil: 'domcontentloaded' });
    await p.locator('#player-name').fill(name);
    await p.locator('#join-form button[type=submit]').click();
    await p.waitForFunction(() => document.body.classList.contains('in-town'));
    phones.push(p);
  }
  await host.waitForFunction(() => (document.querySelector('#stage')?.textContent ?? '').includes('2 in town'));
  await hostCtx.close(); // the host screen is gone

  const [ana, ben] = phones as [Page, Page];
  await ana.locator('#host-vote').waitFor({ state: 'visible', timeout: 10_000 });
  check((await ana.locator('#host-vote .tm-card h2').textContent())?.trim() === 'The host left', 'phones get the host-vote modal when the host screen leaves');
  check(await modalFits(ana, '#host-vote'), 'the host-vote modal fits a phone screen');
  await shot(ana, 'host-vote');
  // A dialog ignores taps for its first moments (modal-guard.js), so a tap meant for the card it replaced cannot vote.
  await ana.waitForTimeout(800);
  await ana.locator('#host-vote button.tm-row', { hasText: 'Ben' }).click();
  await ben.waitForTimeout(800);
  await ben.locator('#host-vote button.tm-row', { hasText: 'Ben' }).click();
  await ben.locator('#host-promo').waitFor({ state: 'visible', timeout: 10_000 });
  check((await ben.locator('#host-promo .tm-card h2').textContent())?.trim() === 'You are the new host', 'the elected phone gets the new-host promo');
  check(await modalFits(ben, '#host-promo'), 'the new-host promo fits a phone screen');
  await shot(ben, 'host-promo');
  await ben.waitForTimeout(800);
  await ben.locator('#host-promo [data-dismiss]').click();
  await ben.locator('#host-promo').waitFor({ state: 'hidden' });
  check(true, 'Not now dismisses the promo');
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  console.log(`E2E handover passed: room ${code}`);
} finally {
  await browser?.close().catch(() => {});
  stop();
}
