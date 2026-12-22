// The scene file: one description of a room that the renderer draws and the rules read.
// Pure. No I/O, so the worker, the tests and the tools can all load the same check.
// See design/decisions/0011 and docs/engine.md.

export type Station = { id: string; x: number; reach: number; label?: string; kind?: 'bell' | 'fire' | 'glow' };
/** x and w are percent of the prop, y is the old percent of its drawn height, top is the surface height in arena units: the one number the server and the screen both use. */
export type Platform = { x: number; w: number; y: number; top: number };
/**
 * A clip is a strip of equal frames laid side by side in one picture, played at a steady rate. Anything that
 * moves in place (a fire, a steam wisp, later a toast running) is a clip. Optional: glow is a halo colour,
 * rise is a drift upward that fades in and out while it plays.
 */
export type Clip = { src: string; frames: number; w: number; h: number; fps: number; glow?: string; rise?: { px: number; seconds: number } };
export type Part = { kind: 'img' | 'clip' | 'smoke' | 'glow' | 'bell'; clip?: string; delay?: number; x: number; y: number; w: number; src?: string; ring?: string; station?: string };
export type Prop = { id: string; x: number; w: number; h?: number; base?: boolean; flip?: boolean; parts: Part[]; platforms?: Platform[] };
export type WallLayer = { kind: 'sprite' | 'sway' | 'beam' | 'dust'; x: number; y: number; w: number; h?: number; src?: string; tilt?: number; themes?: Record<string, string> };
export type ItemSpot = { id: string; x: number; y: number };
export type Scene = {
  id: string;
  title: string;
  games: string[];
  bg: Record<string, string>;
  clips?: Record<string, Clip>;
  board: { width: number; top: number; hang: [number, number]; slate: [number, number, number, number]; tray?: boolean };
  floorY: number;
  wall: WallLayer[];
  stations: Station[];
  items?: ItemSpot[];
  floor: Prop[];
};

const PART_KINDS = new Set(['img', 'clip', 'smoke', 'glow', 'bell']);
const WALL_KINDS = new Set(['sprite', 'sway', 'beam', 'dust']);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Every problem with a scene, in words an artist can act on. An empty list means it is sound. */
export function validateScene(input: unknown): string[] {
  const errs: string[] = [];
  const s = input as Partial<Scene> | null;
  if (!s || typeof s !== 'object') return ['The scene is not an object.'];
  if (typeof s.id !== 'string' || !/^[a-z0-9-]+$/.test(s.id)) errs.push('id must be lowercase letters, digits and dashes.');
  if (typeof s.title !== 'string' || !s.title) errs.push('title is missing.');
  if (!Array.isArray(s.games) || !s.games.length) errs.push('games must name at least one game.');
  if (!s.bg || typeof s.bg.day !== 'string') errs.push('bg needs a day picture.');
  const b = s.board;
  if (!b || !isNum(b.width) || b.width <= 0 || b.width > 1) errs.push('board.width must be a fraction of the room, above 0 and at most 1.');
  else {
    if (!Array.isArray(b.slate) || b.slate.length !== 4 || b.slate.some((n) => !isNum(n) || n < 0 || n > 1)) errs.push('board.slate must be four fractions: left, top, width, height.');
    else if (b.slate[0] + b.slate[2] > 1 || b.slate[1] + b.slate[3] > 1) errs.push('board.slate runs off the board.');
    if (!Array.isArray(b.hang) || b.hang.length !== 2) errs.push('board.hang must be two chain positions.');
  }
  if (!isNum(s.floorY) || s.floorY < 0 || s.floorY > 0.5) errs.push('floorY must be a fraction between 0 and 0.5.');
  for (const [name, c] of Object.entries(s.clips ?? {})) {
    if (!c.src) errs.push(`Clip "${name}" has no src.`);
    if (!Number.isInteger(c.frames) || c.frames < 2) errs.push(`Clip "${name}" needs at least 2 frames.`);
    if (![c.w, c.h, c.fps].every(isNum) || c.w <= 0 || c.h <= 0 || c.fps <= 0) errs.push(`Clip "${name}" needs a positive frame width, height and fps.`);
    if (c.rise && (!isNum(c.rise.px) || !isNum(c.rise.seconds) || c.rise.seconds <= 0)) errs.push(`Clip "${name}" has a rise without px and seconds.`);
  }
  (s.wall ?? []).forEach((l, i) => {
    if (!WALL_KINDS.has(l.kind)) errs.push(`wall[${i}] has an unknown kind "${l.kind}".`);
    if (![l.x, l.y, l.w].every(isNum)) errs.push(`wall[${i}] needs numeric x, y and w.`);
    if (l.kind === 'sprite' && !l.src) errs.push(`wall[${i}] is a sprite without a src.`);
  });
  const ids = new Set<string>();
  const played = new Set<string>();
  (s.floor ?? []).forEach((p) => {
    if (ids.has(p.id)) errs.push(`Two props share the id "${p.id}".`);
    ids.add(p.id);
    if (![p.x, p.w].every(isNum) || p.w <= 0) errs.push(`Prop "${p.id}" needs a numeric x and a positive w.`);
    for (const part of p.parts ?? []) {
      if (!PART_KINDS.has(part.kind)) errs.push(`Prop "${p.id}" has a part of unknown kind "${part.kind}".`);
      if (part.kind === 'clip' && !(part.clip && s.clips?.[part.clip])) errs.push(`Prop "${p.id}" plays a clip that is not defined ("${part.clip}").`);
      if (part.kind === 'img' && !part.src) errs.push(`Prop "${p.id}" has an img part without a src.`);
      if (part.station) played.add(part.station);
    }
    for (const q of p.platforms ?? []) {
      if (!isNum(q.top) || q.top <= 0 || q.top > 300) errs.push(`Prop "${p.id}" has a platform without a surface height (top, in arena units, up to 300).`);
      if (![q.x, q.w, q.y].every(isNum) || q.x < 0 || q.w <= 0 || q.x + q.w > 100 || q.y <= 0 || q.y > 100) errs.push(`Prop "${p.id}" has a platform outside its prop.`);
    }
  });
  for (const st of s.stations ?? []) {
    if (!isNum(st.x) || st.x <= 0 || st.x >= 1000 || !isNum(st.reach) || st.reach <= 0) errs.push(`Station "${st.id}" needs x between 0 and 1000 and a positive reach.`);
    if (!played.has(st.id)) errs.push(`Station "${st.id}" has no part that plays it.`);
  }
  for (const spot of s.items ?? []) {
    if (!spot.id || !isNum(spot.x) || spot.x < 0 || spot.x > 1000 || !isNum(spot.y) || spot.y < 0 || spot.y > 300) errs.push(`Item spot "${spot.id}" needs x between 0 and 1000 and y between 0 and 300.`);
  }
  return errs;
}

export type Surface = { x0: number; x1: number; top: number };

/** The one-way surfaces of a scene in arena units, flips applied. Server and screen both stand on these. */
export function surfacesOf(scene: Pick<Scene, 'floor'>): Surface[] {
  const out: Surface[] = [];
  for (const p of scene.floor) {
    for (const q of p.platforms ?? []) {
      const x0 = p.x + ((p.flip ? 100 - q.x - q.w : q.x) / 100) * p.w;
      out.push({ x0, x1: x0 + (q.w / 100) * p.w, top: q.top });
    }
  }
  return out;
}

/**
 * The toast rig: its parts and its moves as data. A move is a clip with keyframes per part. The browser
 * turns each one into CSS keyframes once (public/town/rig.js). Frame values are CSS, so a move can use any
 * transform property.
 */
export type RigFrame = { at: number } & Record<string, string | number>;
export type RigTrack = { frames: RigFrame[]; delay?: number; style?: string };
export type RigClip = { seconds: number; ease?: string; loop?: boolean; alternate?: boolean; tracks: Record<string, RigTrack> };
export type Rig = { parts: Record<string, string>; clips: Record<string, RigClip> };

export function validateRig(input: unknown): string[] {
  const errs: string[] = [];
  const r = input as Partial<Rig> | null;
  if (!r || typeof r !== 'object' || !r.parts || !r.clips) return ['The rig needs parts and clips.'];
  for (const [name, c] of Object.entries(r.clips)) {
    if (!isNum(c.seconds) || c.seconds <= 0) errs.push(`Clip "${name}" needs a positive length in seconds.`);
    const tracks = Object.entries(c.tracks ?? {});
    if (!tracks.length) errs.push(`Clip "${name}" moves nothing.`);
    for (const [part, t] of tracks) {
      if (!r.parts[part]) errs.push(`Clip "${name}" moves a part the rig does not have ("${part}").`);
      if (!t.frames?.length) errs.push(`Clip "${name}" has no keyframes for "${part}".`);
      for (const f of t.frames ?? []) if (!isNum(f.at) || f.at < 0 || f.at > 100) errs.push(`Clip "${name}" has a keyframe outside 0 to 100 for "${part}".`);
    }
  }
  return errs;
}
