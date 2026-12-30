// A playtest: a swarm of scripted players uses a real room the way a team would. They walk the
// town, steer into a circle, vote, play two full Hot Takes games with punches and item grabs
// under them, drop and rejoin mid-game, and one of them spams the socket until it is cut off. Several rooms of
// different sizes run at the same time, so the server is judged under simultaneous load.
//
//   bun run playtest                      rooms of 8, 30 and 60 at once (the gate)
//   bun run playtest:crowd                one room of 150, a stress run that reports the ceiling
//   SIZES=12,40 bun run playtest          your own sizes
//
// It writes artifacts/runs/<date>-playtest-<sizes>.json and exits non-zero when a room breaks a rule
// (an unexpected error, a player lost, a screen that never caught up).

import { mkdirSync, writeFileSync } from 'node:fs';
import { RINGS, WORLD } from '../src/room-state.ts';
import { BASE, Client, newRoom, sleep, startServer, stopServer } from '../tests/support/client.ts';

const SIZES = (process.env.SIZES ?? '8,30,60').split(',').map(Number);
const DATE = new Date().toISOString().slice(0, 10);
const OVEN = RINGS.find((r) => r.game === 'hot-takes')!;
const pct = (xs: number[], p: number) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))]! : 0);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

type Role = 'walker' | 'brawler' | 'flaky' | 'hog' | 'idle';

class Bot {
  c!: Client;
  phase = 'town';
  x = 0;
  y = 0;
  voted = '';
  errors: string[] = [];
  arena = new Map<string, { x: number; y: number; it: string }>();
  echo: number[] = [];
  probe: { x: number; at: number } | null = null;
  needle = '';
  total = 0;
  sendEvery = 1;
  mine = /data-x="(\d+)" data-y="(\d+)"/;
  constructor(readonly code: string, readonly pid: string, readonly name: string, readonly role: Role) {
    this.needle = `data-id="${pid}"`;
  }

  async connect() {
    this.c = await Promise.race([Client.open(this.code, 'play', false), sleep(8000).then((): never => { throw new Error('the socket did not open in 8 s'); })]);
    this.c.onFrame = (t) => this.hear(t);
    this.c.send({ t: 'join', name: this.name, avatar: '', pid: this.pid, seat: this.pid + '-seat' });
  }
  hear(t: string) {
    const ph = /data-phase="(\w+)"/.exec(t);
    if (ph) this.phase = ph[1]!;
    const tot = /data-total="(\d+)"/.exec(t);
    if (tot) {
      this.total = Number(tot[1]);
      // Match the real phone client: a crowd sends its position less often, one spammer still floods.
      this.sendEvery = this.total > 100 ? 3 : this.total > 60 ? 2 : 1;
    }
    if (t.includes('id="town-state"')) {
      const at = t.indexOf(this.needle);
      if (at >= 0) {
        const me = this.mine.exec(t.slice(at, at + 160));
        if (me) {
          this.x = Number(me[1]); this.y = Number(me[2]);
          if (this.probe && this.x === this.probe.x) { this.echo.push(Date.now() - this.probe.at); this.probe = null; }
        }
      }
    }
    if (t.includes('toast-error')) this.errors.push((/toast-error[^>]*>([^<]*)/.exec(t)?.[1] ?? '').trim());
    if (t.includes('id="arena-state"')) {
      this.arena.clear();
      for (const m of t.matchAll(/<i data-id="([^"]+)"[^>]*data-x="(\d+)" data-y="(\d+)"[^>]*data-it="(\w*)"/g)) this.arena.set(m[1]!, { x: Number(m[2]), y: Number(m[3]), it: m[4]! });
    }
    const vf = /name="round" value="(\d+)"><input type="hidden" name="game" value="(\d+)"><input type="hidden" name="choice"/.exec(t);
    if (vf && t.includes('vote-form') && this.voted !== `${vf[1]}/${vf[2]}`) {
      const key = `${vf[1]}/${vf[2]}`;
      this.voted = key;
      setTimeout(() => {
        for (const action of ['vote', 'guess']) this.c.send({ t: 'act', action, choice: Math.random() < 0.6 ? 'agree' : 'disagree', round: Number(vf[1]), game: Number(vf[2]) });
      }, 100 + Math.random() * 1400);
    }
  }
  step(toward: { x: number; y: number }, len = 45) {
    const dx = toward.x - this.x, dy = toward.y - this.y, d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, len / d);
    this.c.send({ t: 'move', x: Math.round(this.x + dx * k), y: Math.round(this.y + dy * k) });
  }
  tick(voting: boolean, n: number) {
    if (this.c.closed) return;
    if (this.role !== 'hog' && n % this.sendEvery !== 0) return;
    if (this.phase === 'town') {
      if (this.role === 'hog') return;
      if (this.role === 'idle') {
        // An idle toast measures the round trip: one step out, then wait to see it come back.
        if (this.probe && Date.now() - this.probe.at > 3000) this.probe = null;
        if (!this.probe && n % 15 === 0) {
          const x = this.x + (n % 30 === 0 ? 7 : -7);
          this.probe = { x, at: Date.now() };
          this.c.send({ t: 'move', x, y: this.y });
        }
        return;
      }
      if (voting) this.step({ x: OVEN.x + (Math.random() - 0.5) * OVEN.rx, y: OVEN.y + (Math.random() - 0.5) * OVEN.ry });
      else this.step({ x: this.x + (Math.random() - 0.5) * 300, y: this.y + (Math.random() - 0.5) * 300 });
      if (Math.random() < 0.01) this.c.send({ t: 'emote', kind: 'wave' });
    } else if (this.role !== 'idle') {
      const mine = this.arena.get(this.pid);
      const others = [...this.arena].filter(([id]) => id !== this.pid);
      if (!mine || !others.length) return;
      let ax = mine.x, ay = 300;
      if (this.role === 'brawler') {
        const [, t] = others[Math.floor(Math.random() * others.length)]!;
        ax = mine.x + Math.sign(t.x - mine.x) * 40;
        if (Math.abs(t.x - mine.x) < 95) this.c.send({ t: 'punch' });
      } else ax = Math.min(1000, Math.max(0, mine.x + (Math.random() - 0.5) * 120));
      this.c.send({ t: 'arena', x: ax, y: ay, f: ax >= mine.x ? 1 : -1 });
      if (mine.it) this.c.send({ t: 'use' });
    }
  }
}

interface Result { size: number; ok: boolean; problems: string[]; metrics: Record<string, number | string> }

async function playRoom(size: number): Promise<Result> {
  const problems: string[] = [];
  const { code, hostKey } = await newRoom();
  const host = await Client.open(code, 'host');
  host.send({ t: 'claim_host', key: hostKey });
  const roles: Role[] = ['walker', 'brawler', 'flaky', 'idle'];
  const bots = Array.from({ length: size }, (_, i) => new Bot(code, `b${i}`, `Bot${String(i).padStart(3, '0')}`, i === 0 && size >= 8 ? 'hog' : roles[i % roles.length]!));
  const joinStart = Date.now();
  for (let i = 0; i < bots.length; i += 25) await Promise.all(bots.slice(i, i + 25).map((b) => b.connect()));
  await host.waitFor(`${size} in town`, 20_000).catch(() => problems.push(`the host never saw ${size} players in town`));
  const joinMs = Date.now() - joinStart;

  const reconnects: string[] = [];
  let voting = false;
  let n = 0;
  const lag: number[] = [];
  let lastTick = Date.now();
  const loop = setInterval(() => { const now = Date.now(); lag.push(now - lastTick - 100); lastTick = now; n++; for (const b of bots) b.tick(voting, n); }, 100);
  const window = async (ms: number) => {
    const f0 = bots.map((b) => b.c.frameCount), b0 = bots.map((b) => b.c.bytes), t0 = Date.now();
    await sleep(ms);
    const s = (Date.now() - t0) / 1000;
    const rows = bots.map((b, i) => ({ fps: (b.c.frameCount - f0[i]!) / s, kbs: (b.c.bytes - b0[i]!) / 1024 / s, role: b.role }));
    const phones = rows.filter((r) => r.role !== 'hog');
    return { fps: mean(phones.map((r) => r.fps)), kbs: mean(phones.map((r) => r.kbs)), maxKbs: Math.max(...phones.map((r) => r.kbs)) };
  };

  const calm = await window(5000);
  // One player spams the socket at 100 steps a second. Everyone else should barely notice.
  const hog = bots[0]!;
  let spam: ReturnType<typeof setInterval> | null = null;
  if (hog.role === 'hog') spam = setInterval(() => { for (let i = 0; i < 2; i++) hog.c.send({ t: 'move', x: Math.round(hog.x + (Math.random() - 0.5) * 100), y: Math.round(hog.y + (Math.random() - 0.5) * 100) }); }, 20);
  const stormy = await window(5000);
  if (spam) clearInterval(spam);

  const convergence: number[] = [];
  const settle = async (expect: string, t0: number) => {
    const end = Date.now() + 5000;
    while (Date.now() < end) {
      if (bots.every((b) => b.c.closed || b.phase === expect)) { convergence.push(Date.now() - t0); return; }
      await sleep(15);
    }
    const stuckBots = bots.filter((b) => !b.c.closed && b.phase !== expect);
    problems.push(`${stuckBots.length} of ${size} screens were still not on "${expect}" after 5 s (${stuckBots.slice(0, 3).map((b) => `${b.name} ${b.role} on ${b.phase}`).join(', ')})`);
    convergence.push(5000);
  };

  const gameMetrics: Array<{ fps: number; kbs: number }> = [];
  for (let game = 1; game <= 2; game++) {
    voting = true;
    host.send({ t: 'town_open', seconds: 8 });
    await sleep(2500);
    host.send({ t: 'town_skip' });
    await settle('lobby', Date.now());
    voting = false;
    const flaky = bots.filter((b) => b.role === 'flaky');
    const clicks = async (expectNext: string) => {
      // The host is its own socket: its lobby screen can land a moment after every bot's has, so wait for it.
      const until = Date.now() + 3000;
      while (!host.stage.includes('value="advance"') && Date.now() < until) await sleep(25);
      const frame = host.stage.includes('value="advance"') ? host.stage : undefined;
      const m = frame && /name="phase" value="(\w+)"><input type="hidden" name="round" value="(\d+)"><input type="hidden" name="game" value="(\d+)"/.exec(frame);
      if (!m) { problems.push('the host had no advance button to press'); return false; }
      const t0 = Date.now();
      host.send({ t: 'advance', phase: m[1], round: Number(m[2]), game: Number(m[3]) });
      await settle(expectNext, t0);
      return true;
    };
    const f0 = bots.map((b) => b.c.frameCount), b0 = bots.map((b) => b.c.bytes), t0 = Date.now();
    for (let round = 1; round <= 5; round++) {
      if (round === 1 && !(await clicks('prompt'))) break;
      if (!(await clicks('answer'))) break;
      // A flaky player drops and comes back in the middle of voting.
      if (round === 2) {
        const dropped = flaky.slice(0, 3);
        for (const b of dropped) b.c.close();
        await sleep(600);
        await Promise.all(dropped.map((b) => b.connect().then(() => { reconnects.push(`${b.name} ok`); }, (e) => { reconnects.push(`${b.name} FAILED ${String(e)}`); })));
      }
      await sleep(2200);
      if (!(await clicks('reveal'))) break;
      if (!(await clicks('score'))) break;
      if (!(await clicks(round === 5 ? 'town' : 'prompt'))) break;
    }
    const s = (Date.now() - t0) / 1000;
    const phones = bots.filter((b) => b.role !== 'hog');
    gameMetrics.push({ fps: mean(phones.map((b) => (b.c.frameCount - f0[bots.indexOf(b)]!) / s)), kbs: mean(phones.map((b) => (b.c.bytes - b0[bots.indexOf(b)]!) / 1024 / s)) });
    await sleep(1500);
  }
  clearInterval(loop);

  // The server closes a socket that floods it (src/limits.ts), so losing the spammer is the rule working.
  // Its first cut is 1013, as for any seated player; this bot does not come back for a second.
  const cutOff = (b: Bot) => b.role === 'hog' && b.c.closed?.code === 1013;
  if (spam && !cutOff(hog)) problems.push('the spammer was never cut off');
  const online = bots.filter((b) => !b.c.closed).length;
  if (reconnects.some((r) => r.includes('FAILED'))) problems.push(`reconnects: ${reconnects.filter((r) => r.includes('FAILED')).slice(0, 3).join('; ')}`);
  const gone = bots.filter((b) => b.c.closed && !cutOff(b)).map((b) => `${b.name}(${b.role}, code ${b.c.closed!.code})`);
  if (gone.length) problems.push(`${gone.length} players ended disconnected: ${gone.slice(0, 4).join(', ')} [reconnects: ${reconnects.join(', ') || 'none ran'}]`);
  const errors = bots.flatMap((b) => b.errors).filter(Boolean);
  const unexpected = errors.filter((e) => !/earlier phase|earlier game|replaced|sit this vote out|A game is running|already here|No Hot Takes|arena opens|Voting is not open|earlier take|Waiting for|town is open/.test(e));
  if (unexpected.length) problems.push(`unexpected errors: ${[...new Set(unexpected)].slice(0, 4).join(' | ')}`);
  const echo = bots.flatMap((b) => b.echo);
  if (pct(convergence, 0.95) > 3000) problems.push(`p95 time for every screen to follow a host move was ${pct(convergence, 0.95)} ms`);
  const maxFrame = Math.max(...bots.map((b) => b.c.maxFrame));
  const result: Result = {
    size, ok: problems.length === 0, problems,
    metrics: {
      joinSeconds: +(joinMs / 1000).toFixed(1),
      calmFramesPerSec: +calm.fps.toFixed(1), calmKBPerSec: +calm.kbs.toFixed(1),
      spamFramesPerSec: +stormy.fps.toFixed(1), spamKBPerSec: +stormy.kbs.toFixed(1),
      gameFramesPerSec: +mean(gameMetrics.map((g) => g.fps)).toFixed(1), gameKBPerSec: +mean(gameMetrics.map((g) => g.kbs)).toFixed(1),
      maxFrameKB: +(maxFrame / 1024).toFixed(1),
      echoP50ms: pct(echo, 0.5), echoP95ms: pct(echo, 0.95),
      convergenceP50ms: pct(convergence, 0.5), convergenceP95ms: pct(convergence, 0.95), convergenceMaxMs: Math.max(0, ...convergence),
      harnessLagP95ms: Math.max(0, pct(lag, 0.95)),
      errorFragments: errors.length, online, drops: size - online - (cutOff(hog) ? 1 : 0),
    },
  };
  host.close();
  for (const b of bots) b.c.close();
  return result;
}

await startServer();
const watchdog = setTimeout(() => { console.log('Playtest watchdog: still running after 9 minutes, giving up.'); stopServer(); process.exit(2); }, 9 * 60_000);
try {
  console.log(`playtest on ${BASE}: rooms of ${SIZES.join(', ')} players at the same time (the world is ${WORLD.w}x${WORLD.h})`);
  const t0 = Date.now();
  const results = await Promise.all(SIZES.map((s) => playRoom(s)));
  const out = { date: DATE, seconds: Math.round((Date.now() - t0) / 1000), results };
  mkdirSync('artifacts/runs', { recursive: true });
  writeFileSync(`artifacts/runs/${DATE}-playtest-${SIZES.join('-')}.json`, JSON.stringify(out, null, 2) + '\n');
  for (const r of results) {
    console.log(`\n${r.ok ? 'ok  ' : 'FAIL'} ${String(r.size).padStart(3)} players`);
    for (const [k, v] of Object.entries(r.metrics)) console.log(`       ${k.padEnd(20)} ${v}`);
    for (const p of r.problems) console.log(`       PROBLEM ${p}`);
  }
  if (results.some((r) => !r.ok)) { console.log('\nPlaytest failed.'); process.exitCode = 1; }
  else console.log(`\nPlaytest passed in ${out.seconds} s.`);
} finally {
  clearTimeout(watchdog);
  stopServer();
}
