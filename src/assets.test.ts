// Static checks that nothing points at a file that is not there. A renamed sprite, a pruned art
// file or a stale generated page fails here instead of as a broken picture in front of a room.

import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RINGS, AVATAR_BASES, AVATAR_HATS } from './room-state.ts';

const PUBLIC = join(import.meta.dir, '..', 'public');
const pages = ['index.html', 'host.html', 'play.html', 'avatar.html', 'counter.html', 'town/host.html', 'town/phone.html', 'town/town-scene.html'];

/** Local files a page names in src, href or url(). Absolute URLs and routes are left out. */
function refs(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/(?:src|href)="([^"#]+)"|url\(["']?(\/[^"')]+)["']?\)/g)) {
    const ref = (m[1] ?? m[2] ?? '').split('?')[0]!;
    if (!ref || /^(https?:|data:|mailto:|\/\/|javascript:)/.test(ref) || /[${}\s]/.test(ref)) continue;
    out.add(ref);
  }
  return [...out];
}

function resolves(page: string, ref: string): boolean {
  const base = ref.startsWith('/') ? join(PUBLIC, ref) : join(PUBLIC, page, '..', ref);
  if (existsSync(base)) return true;
  // The worker serves /play and /host without the extension.
  return existsSync(`${base}.html`);
}

describe('every page points at files that exist', () => {
  for (const page of pages) {
    test(page, () => {
      const html = readFileSync(join(PUBLIC, page), 'utf8');
      const missing = refs(html).filter((r) => !resolves(page, r));
      expect(missing).toEqual([]);
    });
  }
});

describe('the town data names real art', () => {
  const art = new Set(readdirSync(join(PUBLIC, 'art')).map((f) => f.replace(/\.webp$/, '')));
  test('every avatar base has a body and two legs', () => {
    for (const base of AVATAR_BASES) {
      for (const part of ['body', 'legL', 'legR']) expect(art.has(`${base}-${part}`)).toBe(true);
    }
  });
  test('every hat has a sprite', () => {
    for (const hat of AVATAR_HATS) expect(art.has(`hat-${hat}`)).toBe(true);
  });
  test('every circle belongs to a building that has a sprite', () => {
    const buildings = new Set(['oven', 'library', 'townhall', 'postoffice', 'icing', 'cafe', 'bandstand', 'crumbclub', 'toastie-hall']);
    expect(RINGS.length).toBeGreaterThanOrEqual(8);
    for (const b of buildings) expect(art.has(b)).toBe(true);
  });
  test('every building has its own roof snow overlay', () => {
    for (const b of ['library', 'townhall', 'postoffice', 'icing', 'oven', 'cafe', 'bandstand', 'crumbclub', 'toastie-hall']) {
      expect(art.has(`season-snow-${b}`)).toBe(true);
    }
  });
  test('the art manifest lists only files that exist', () => {
    const manifest = JSON.parse(readFileSync(join(import.meta.dir, '..', 'assets', 'art', 'used-in-town.json'), 'utf8')) as unknown;
    const names: string[] = Array.isArray(manifest) ? manifest : Object.keys(manifest as Record<string, unknown>);
    const strays = names.filter((n) => typeof n === 'string' && !art.has(n.replace(/^.*\//, '').replace(/\.webp$/, '')));
    expect(strays).toEqual([]);
  });
});

describe('the generated town is in step with its sources', () => {
  test('every <img> in the live scene is a file in public/art', () => {
    const scene = readFileSync(join(PUBLIC, 'town', 'town-scene.html'), 'utf8');
    const missing = [...scene.matchAll(/src="\/art\/([^"]+)"/g)].map((m) => m[1]!).filter((f) => !existsSync(join(PUBLIC, 'art', f)));
    expect(missing).toEqual([]);
  });
  test('the live scene carries every building circle id the room can vote on', () => {
    const scene = readFileSync(join(PUBLIC, 'town', 'town-scene.html'), 'utf8');
    for (const r of RINGS) expect(scene).toContain(r.building);
  });
  test('seasonal flags, forests, accessories and room backdrops ship', () => {
    const artFiles = new Set(readdirSync(join(PUBLIC, 'art')).map((f) => f.replace(/\.webp$/, '')));
    for (const f of ['flag-valentines-cream-strip', 'flag-valentines-red-strip', 'flag-easter-butter-strip', 'flag-easter-mint-strip', 'forest-top-christmas', 'forest-top-halloween', 'forest-side-christmas', 'forest-side-halloween', 'hat-valentines-headband', 'hat-easter-bunny-ears']) {
      expect(artFiles.has(f)).toBe(true);
    }
    for (const room of ['bakery', 'library', 'windmill', 'townhall']) {
      for (const theme of ['valentines', 'easter']) expect(existsSync(join(PUBLIC, 'rooms', room, `bg-${theme}.webp`))).toBe(true);
    }
  });
  test('the prototype pages hand over to the live pages', () => {
    for (const p of ['host.html', 'phone.html']) {
      expect(readFileSync(join(PUBLIC, 'town', p), 'utf8')).toContain('location');
    }
  });
});

describe('the landing page and toast builder describe what ships', () => {
  test('the hub lists all three playable games and links the source', () => {
    const html = readFileSync(join(PUBLIC, 'index.html'), 'utf8');
    for (const game of ['Hot Takes', 'Trivia', 'Estimate It']) expect(html).toContain(game);
    expect(html).toContain('https://github.com/tjakoen/toast');
    expect(html).not.toContain('being built');
  });
  test('the toast builder remembers the pick and sends you on to a room', () => {
    const html = readFileSync(join(PUBLIC, 'avatar.html'), 'utf8');
    expect(html).toContain("localStorage.setItem('toast:avatar'");
    expect(html).toContain("localStorage.getItem('toast:avatar'");
    expect(html).toContain("location.href = 'play.html'");
  });
});

describe('the shipped vendor assets are self-hosted', () => {
  test('the four Redaction fonts ship with the site', () => {
    for (const f of ['redaction-400.woff2', 'redaction-35-400.woff2', 'redaction-50-400.woff2', 'redaction-70-400.woff2']) {
      expect(existsSync(join(PUBLIC, 'fonts', f))).toBe(true);
    }
  });
  test('htmx, the ws extension and the GRAIN styles are local', () => {
    for (const f of ['vendor/htmx.min.js', 'vendor/htmx-ws.js', 'vendor/grain/styles/variables.css', 'vendor/grain/styles/global.css', 'vendor/grain/styles/grain.css', 'vendor/grain/styles/themes/brioche.css']) {
      expect(existsSync(join(PUBLIC, f))).toBe(true);
    }
    for (const page of pages) {
      const html = readFileSync(join(PUBLIC, page), 'utf8');
      expect(html).not.toContain('cdn.jsdelivr.net');
    }
  });
});

describe('seasonal layers stay in their own theme', () => {
  test('forest and season groups use full theme names and hidden alternates stay hidden', () => {
    const scene = readFileSync(join(PUBLIC, 'town', 'town-scene.html'), 'utf8');
    for (const t of ['christmas', 'halloween', 'valentines', 'easter']) expect(scene).toContain(`class="season ${t}"`);
    expect(scene).toContain('.bb>img.forest-alt,.bb>img.fs-sea{position:absolute;inset:0;display:none}');
    expect(scene).toContain('.stage[data-season="christmas"] .bb>img.forest-alt.christmas');
    expect(scene).toContain('.stage[data-season="halloween"] .bb>img.forest-alt.halloween');
    expect(scene).toContain('class="forest-alt christmas"');
    expect(scene).toContain('class="forest-alt halloween"');
    expect(scene).not.toContain('class="forest-alt xmas"');
    expect(scene).toContain('.hat:not(.sh):not(.live-hat){display:none}');
    expect(scene).toContain('.sh-val,.stage[data-season="easter"] .sh-east{display:block}');
    expect(readFileSync(join(PUBLIC, 'town', 'town-avatars.js'), 'utf8')).toContain('class="hat live-hat"');
  });

  test('each season group carries only its own props', () => {
    const scene = readFileSync(join(PUBLIC, 'town', 'town-scene.html'), 'utf8');
    const section = (theme: string) => {
      const start = scene.indexOf(`<div class="season ${theme}">`);
      expect(start).toBeGreaterThan(-1);
      const after = scene.indexOf('<div class="season ', start + 1);
      const end = after === -1 ? scene.indexOf('<div class="season-tint"', start) : after;
      return scene.slice(start, end);
    };
    const belongs: Record<string, string[]> = {
      christmas: ['season-snow-', 'season-xmas-', 'season-candy-lamp'],
      halloween: ['season-pumpkins', 'season-hall-', 'season-bat-bunting'],
      valentines: ['season-val-'],
      easter: ['season-east-'],
    };
    for (const [theme, wants] of Object.entries(belongs)) {
      const html = section(theme);
      for (const want of wants) expect(html).toContain(want);
      for (const other of Object.keys(belongs)) {
        if (other === theme) continue;
        for (const leak of belongs[other]!.filter((p) => !belongs[theme]!.includes(p))) expect(html).not.toContain(leak);
      }
    }
  });
});

describe('town motion and preloading stay flicker free', () => {
  test('no town image is lazy-loaded', () => {
    const scene = readFileSync(join(PUBLIC, 'town', 'town-scene.html'), 'utf8');
    expect(scene).not.toContain('loading="lazy"');
    expect(scene).toContain('loading="eager"');
  });
  test('every animated strip has frames, a gentle period and a real file', () => {
    const frames = JSON.parse(readFileSync(join(import.meta.dir, '..', 'assets', 'art', 'anim-frames.json'), 'utf8')) as Record<string, { w: number; h: number; frames: number; seconds: number }>;
    const art = new Set(readdirSync(join(PUBLIC, 'art')).map((f) => f.replace(/\.webp$/, '')));
    for (const [name, meta] of Object.entries(frames)) {
      expect(art.has(name)).toBe(true);
      expect([2, 4]).toContain(meta.frames);
      expect(meta.seconds).toBeGreaterThanOrEqual(2.4);
    }
    expect(frames['flag-christmas-cream-strip']?.frames).toBe(4);
    expect(frames['season-xmas-lantern-strip']?.frames).toBe(4);
    expect(frames['fountain-strip']?.frames).toBe(4);
  });
  test('the swing is a planted frame with a rotating seat layer', () => {
    const scene = readFileSync(join(PUBLIC, 'town', 'town-scene.html'), 'utf8');
    const anchor = JSON.parse(readFileSync(join(import.meta.dir, '..', 'assets', 'art', 'swing-anchor.json'), 'utf8')) as { pivotX: number; pivotY: number };
    expect(scene).toContain('class="bb swing"');
    expect(scene).toContain('class="swing-seat"');
    expect(scene).toContain(`transform-origin:${anchor.pivotX}% ${anchor.pivotY}%`);
    expect(scene).toContain('.bb.swing .swing-seat{animation:swingSeat');
    expect(scene).not.toContain('swing-seat-strip');
    expect(scene).not.toContain('@keyframes swingy');
    expect(existsSync(join(PUBLIC, 'art', 'swing-seat.webp'))).toBe(true);
    expect(existsSync(join(PUBLIC, 'art', 'swing-seat-strip.webp'))).toBe(false);
  });
});

describe('the town scene knows every playable building', () => {
  test('the scene metadata lists both playable circles', () => {
    const scene = readFileSync(join(PUBLIC, 'town', 'town-scene.html'), 'utf8');
    const meta = /<script type="application\/json" id="town-meta">(.*?)<\/script>/s.exec(scene);
    expect(meta).not.toBeNull();
    const parsed = JSON.parse(meta![1]!) as { playable: string[] };
    expect(parsed.playable).toEqual(['category-clash', 'estimate-it', 'hot-takes', 'stack-trace', 'trivia']);
    expect(scene).toContain('class="ring" data-g="trivia"');
    expect(scene).toContain('class="ring" data-g="estimate-it"');
  });
  test('the scene carries seasonal accessory hats but keeps them out of the normal picker', () => {
    const scene = readFileSync(join(PUBLIC, 'town', 'town-scene.html'), 'utf8');
    const meta = /<script type="application\/json" id="town-meta">(.*?)<\/script>/s.exec(scene)!;
    const parsed = JSON.parse(meta[1]!) as { hats: Record<string, unknown>; pickHats: string[]; hatSizes: Record<string, number[]> };
    expect(parsed.hats['valentines-headband']).toBeDefined();
    expect(parsed.hats['easter-bunny-ears']).toBeDefined();
    expect(parsed.pickHats).not.toContain('valentines-headband');
    expect(parsed.pickHats).not.toContain('easter-bunny-ears');
    expect(parsed.hatSizes['valentines-headband']?.length).toBe(2);
  });
});
