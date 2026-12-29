// A bare WebSocket client for the room, shared by the integration tests and the playtest. It keeps
// every frame the room sends, so a test can wait for text to appear and count what it cost.

import { spawn, type ChildProcess } from 'node:child_process';
import { requireFreePort } from '../../tools/port.ts';

export const PORT = Number(process.env.TOAST_PORT ?? 8797);
export const BASE = process.env.TOAST_URL ?? `http://127.0.0.1:${PORT}`;
const WS = BASE.replace(/^http/, 'ws');
let server: ChildProcess | null = null;

/** Start `wrangler dev` unless TOAST_URL points at a server that is already up. */
export async function startServer(): Promise<void> {
  if (!process.env.TOAST_URL) {
    await requireFreePort(PORT);
    server = spawn('bun', ['x', 'wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'HOST_GRACE_MS:1200'], {
      cwd: new URL('../..', import.meta.url).pathname, stdio: 'ignore', detached: true,
    });
  }
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    try { if ((await fetch(`${BASE}/host.html`)).ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`no server answered at ${BASE}`);
}

export function stopServer(): void {
  if (server?.pid) try { process.kill(-server.pid, 'SIGTERM'); } catch { /* already gone */ }
}

export class Client {
  frames: string[] = [];
  frameCount = 0;
  bytes = 0;
  maxFrame = 0;
  sent = 0;
  /** The latest full screen the room sent (the one with id="stage"), kept even after soft updates push it out of frames. */
  stage = '';
  closed: { code: number } | null = null;
  onFrame: ((text: string) => void) | null = null;
  private ws!: WebSocket;

  static async open(code: string, surface: 'host' | 'play' | 'counter', keep = true): Promise<Client> {
    const c = new Client();
    c.ws = new WebSocket(`${WS}/room/${code}/ws?surface=${surface}`);
    c.ws.onmessage = (e) => {
      const t = String(e.data);
      c.frameCount++;
      c.bytes += t.length;
      if (t.length > c.maxFrame) c.maxFrame = t.length;
      if (t.includes('id="stage"')) c.stage = t;
      if (keep) { c.frames.push(t); if (c.frames.length > 400) c.frames.splice(0, 200); }
      c.onFrame?.(t);
    };
    c.ws.onclose = (e) => { c.closed = { code: e.code }; };
    await new Promise<void>((res, rej) => { c.ws.onopen = () => res(); c.ws.onerror = () => rej(new Error('socket error')); });
    return c;
  }
  send(msg: Record<string, unknown>) { this.sent++; this.ws.send(JSON.stringify(msg)); }
  raw(text: string) { this.ws.send(text); }
  close() { try { this.ws.close(); } catch { /* already closed */ } }
  last(text: string): string | undefined { return [...this.frames].reverse().find((f) => f.includes(text)); }
  async waitFor(text: string, ms = 4000): Promise<string> {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const hit = this.last(text);
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error(`never saw "${text}" in ${this.frameCount} frames; last: ${(this.frames.at(-1) ?? '').slice(0, 160)}`);
  }
}

export async function newRoom(): Promise<{ code: string; hostKey: string }> {
  const res = await fetch(`${BASE}/api/rooms`, { method: 'POST' });
  if (!res.ok) throw new Error(`could not create a room: ${res.status}`);
  return (await res.json()) as { code: string; hostKey: string };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
