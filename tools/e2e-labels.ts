// Browser check that no two vote labels on the host town overlap, measured on the rendered boxes at
// three screen sizes. An estimate in world units cannot see the host's zoom, so this looks at pixels.
//
//   bun run e2e:labels

import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { requireFreePort } from './port.ts';

const PORT = Number(process.env.PORT ?? 8794);
const BASE = `http://127.0.0.1:${PORT}`;
await requireFreePort(PORT);
const server = spawn('bunx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], {
  cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore', detached: true,
});
const stop = () => { try { process.kill(-server.pid!, 'SIGTERM'); } catch {} };
process.on('exit', stop);

async function ready() {
  const end = Date.now() + 120_000;
  while (Date.now() < end) {
    try { if ((await fetch(`${BASE}/host.html`)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('wrangler dev did not start');
}

try {
  await ready();
  const browser = await chromium.launch();
  const bad: string[] = [];
  for (const [w, h] of [[1280, 720], [1600, 900], [1920, 1080]] as const) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    page.setDefaultTimeout(90_000);
    await page.goto(`${BASE}/host`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.getByRole('button', { name: 'Create a room' }).click();
    await page.waitForSelector('.rl .rt', { timeout: 60_000 });
    await page.waitForTimeout(3000);
    const boxes = await page.$$eval('.rl .rt', (els) => els.map((e) => {
      const r = e.getBoundingClientRect();
      return { name: (e.textContent ?? '').trim(), l: r.left, r: r.right, t: r.top, b: r.bottom };
    }));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!, b = boxes[j]!;
      const x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (x > 2 && y > 2) bad.push(`${w}x${h}: "${a.name}" overlaps "${b.name}" by ${Math.round(x)}x${Math.round(y)} px`);
    }
    console.log(`ok ${w}x${h}: ${boxes.length} labels measured`);
  }
  await browser.close();
  if (bad.length) { console.error(bad.join('\n')); process.exitCode = 1; } else console.log('ok no two labels overlap');
} finally {
  stop();
}
