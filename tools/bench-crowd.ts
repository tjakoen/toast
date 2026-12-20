// Serve the repo's public folder plus the crowd render benchmark, so a real browser (a desktop, then a
// mid-range phone on the same network) can measure the arena's hot path: moving N toasts every frame as
// DOM elements against one canvas. Nothing here ships.
//
//   bun run tools/bench-crowd.ts            then open http://127.0.0.1:8801/bench on the device
//
// The page runs 30, 60 and 150 toasts, each in DOM and canvas mode, for 3.6 seconds, and leaves the
// result in window.RES and in the table it draws: frame time (average, p95, max) and script time per frame.
import { file } from 'bun';

const PUBLIC = new URL('../public/', import.meta.url).pathname;
const BENCH = new URL('./crowd-bench.html', import.meta.url).pathname;
const server = Bun.serve({
  port: Number(process.env.PORT ?? 8801),
  hostname: process.env.HOST ?? '127.0.0.1',
  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === '/bench') return new Response(file(BENCH), { headers: { 'content-type': 'text/html' } });
    const f = file(PUBLIC + path.replace(/^\/+/, ''));
    return (await f.exists()) ? new Response(f) : new Response('not found', { status: 404 });
  },
});
console.log(`Crowd benchmark: http://${server.hostname}:${server.port}/bench  (HOST=0.0.0.0 to reach it from a phone)`);
