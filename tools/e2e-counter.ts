// Browser check for the M0 counter page: 20 phones in one room bump one counter and every
// phone swaps the new value in. Starts wrangler dev itself, so no other server is needed.
//
//   bun run e2e:counter
//
// The page loads htmx and the ws extension from jsdelivr, so this needs network access.

import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8790);
const BASE = `http://127.0.0.1:${PORT}`;
const PHONES = 20;
let code = '';
const hostileName = 'Bo & "x" <b>';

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
      const res = await fetch(`${BASE}/counter.html`);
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

let browser;
try {
  await ready();
  browser = await chromium.launch();
  const entryCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const entry = await entryCtx.newPage();
  await entry.goto(`${BASE}/counter.html`, { waitUntil: 'load' });
  await entry.locator('#create-room').click();
  await entry.waitForFunction(() => (new URLSearchParams(location.search).get('code') ?? '').length === 4);
  code = new URL(entry.url()).searchParams.get('code')!;
  const missing = code === 'BBBB' ? 'CCCC' : 'BBBB';
  const badCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const bad = await badCtx.newPage();
  await bad.goto(`${BASE}/counter.html?code=${missing}`, { waitUntil: 'load' });
  await bad.waitForFunction((c) => (document.querySelector('#code-error')?.textContent ?? '').includes(`Room ${c} does not exist`), missing);
  check(await bad.locator('#code-form').isVisible(), 'the counter keeps the code form for a room that does not exist');
  check(await bad.locator('#room').isHidden(), 'the counter does not open a room that does not exist');
  check((await bad.locator('#code-form input[name="code"]').inputValue()) === missing, 'the counter leaves the bad code in the field to fix');
  await badCtx.close();
  await entryCtx.close();
  const pages = await Promise.all(
    Array.from({ length: PHONES }, async (_, i) => {
      const context = await browser!.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e: Error) => errors.push(e.message));
      await page.goto(`${BASE}/counter.html?code=${code}`, { waitUntil: 'load' });
      await page.waitForSelector('#room:not([hidden])');
      return { page, errors, name: i === PHONES - 1 ? hostileName : `Phone ${i + 1}` };
    }),
  );
  console.log(`ok ${PHONES} pages loaded at /counter.html?code=${code}`);

  // Every phone joins through the form with htmx ws-send.
  await Promise.all(
    pages.map(async ({ page, name }) => {
      const form = page.locator('form', { has: page.locator('input[name="t"][value="join"]') });
      await form.locator('input[name="name"]').fill(name);
      await form.locator('button').click();
    }),
  );

  for (const { page } of pages) {
    await page.waitForFunction(
      (n) => document.querySelectorAll('#players li').length === n,
      PHONES,
      { timeout: 15_000 },
    );
  }
  check(true, `every page lists ${PHONES} players after all joined`);

  const firstPage = pages[0]!.page;
  const names = await firstPage.locator('#players li').allTextContents();
  check(
    names.some((t) => t.replace(/\s*host\s*$/, '').trim() === hostileName),
    'the hostile name is shown as text, not HTML',
  );

  // The first 19 phones bump once each.
  for (const { page } of pages.slice(0, PHONES - 1)) {
    await page.locator('form', { has: page.locator('input[name="t"][value="bump"]') }).locator('button').click();
    await page.waitForTimeout(40);
  }
  // Wait until every page shows 19 before the last phone bumps.
  for (const { page } of pages) {
    await page.waitForFunction(
      (want) => document.querySelector('.counter-value')?.textContent === String(want),
      PHONES - 1,
      { timeout: 15_000 },
    );
  }
  check(true, `after ${PHONES - 1} phones bumped, all pages show ${PHONES - 1}`);

  // The last phone (hostile name) bumps; every page must swap in 20 and their name as text.
  const last = pages[PHONES - 1]!;
  await last.page.locator('form', { has: last.page.locator('input[name="t"][value="bump"]') }).locator('button').click();
  for (const { page } of pages) {
    await page.waitForFunction(
      (want) => document.querySelector('.counter-value')?.textContent === String(want),
      PHONES,
      { timeout: 15_000 },
    );
  }
  check(true, `after all ${PHONES} phones bumped, every page shows ${PHONES}`);

  for (const { page } of pages) {
    await page.waitForFunction(
      (want) => document.querySelector('.counter-by')?.textContent === `Last bumped by ${want}`,
      hostileName,
      { timeout: 15_000 },
    );
  }
  check(true, 'every page shows the hostile name escaped in the last-bumped line');

  await firstPage.reload({ waitUntil: 'load' });
  await firstPage.waitForFunction(
    (want) => document.querySelector('.counter-value')?.textContent === String(want),
    PHONES,
    { timeout: 15_000 },
  );
  check(true, 'a reloaded page receives the current counter on connect');

  const pageErrors = pages.flatMap(({ errors }) => errors);
  check(pageErrors.length === 0, `no page errors (${pageErrors.join('; ') || 'none'})`);
  console.log(`E2E counter passed: ${PHONES} phones, room ${code}`);
} finally {
  await browser?.close().catch(() => {});
  stopServer();
}
